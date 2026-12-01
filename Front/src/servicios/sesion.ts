// Sesión de la persona: UNA sola fuente para todo el portal (30 nov 2026).
// Antes cada pantalla escuchaba a Supabase por su cuenta y arrancaba como visitante: al cambiar de página aparecía
// «Ingresar» un momento, y un fallo de red bastaba para que pareciera que había que volver a iniciar sesión.
// Aquí se sabe desde el primer momento por la sesión guardada en el navegador, se confirma con Supabase en segundo
// plano y solo se quita cuando de verdad se cerró. Es solo lo que se muestra: el servidor valida cada petición.
import { useSyncExternalStore } from 'react';
import { ErrorServicio, obtenerSupabase } from './api';
import { consultarMiAcceso, type AccesoCuenta } from './auth';

export type Sesion = {
    usuario: string | null | undefined; // undefined: aún no se sabe; null: visitante
    correo: string;
    acceso: AccesoCuenta | null; // roles y permisos; null mientras no se conocen
    negada: boolean; // el servidor no acepta la cuenta (deshabilitada o sesión revocada)
};

const VISITANTE: Sesion = { usuario: null, correo: '', acceso: null, negada: false };
const VIGENCIA_ACCESO = 5 * 60_000;
const ESPERAS = [3_000, 10_000, 30_000]; // reintentos si los permisos no llegan

/** Quién tiene la sesión guardada en este navegador (la escribe Supabase), o null. */
export function sesionGuardada(almacenes: (Storage | undefined)[]): { usuario: string; correo: string } | null {
    for (const almacen of almacenes) {
        if (!almacen) continue;
        try {
            for (let i = 0; i < almacen.length; i++) {
                const clave = almacen.key(i);
                if (!clave || !/^sb-.+-auth-token$/.test(clave)) continue;
                const datos = JSON.parse(almacen.getItem(clave) ?? 'null') as { refresh_token?: string; user?: { id?: string; email?: string } } | null;
                if (datos?.refresh_token && datos.user?.id) return { usuario: datos.user.id, correo: datos.user.email ?? 'Cuenta activa' };
            }
        } catch { /* almacenamiento no disponible o dañado */ }
    }
    return null;
}

const guardada = () => {
    if (typeof window === 'undefined') return null;
    try { return sesionGuardada([window.localStorage, window.sessionStorage]); } catch { return null; }
};

function inicial(): Sesion {
    if (typeof window === 'undefined') return { ...VISITANTE, usuario: undefined };
    const previa = guardada();
    return previa ? { ...VISITANTE, ...previa } : VISITANTE;
}

let actual = inicial();
const oyentes = new Set<() => void>();
function establecer(nueva: Sesion) {
    if (nueva.usuario === actual.usuario && nueva.correo === actual.correo && nueva.acceso === actual.acceso && nueva.negada === actual.negada) return;
    actual = nueva;
    oyentes.forEach((avisar) => avisar());
}

let accesoEn = 0;
let generacion = 0;
function revisarAcceso(intento = 0) {
    const usuario = actual.usuario;
    if (!usuario) return;
    const esta = ++generacion;
    consultarMiAcceso().then((acceso) => {
        if (esta !== generacion || actual.usuario !== usuario) return;
        if (acceso.usuarioId && acceso.usuarioId !== usuario) return;
        accesoEn = Date.now();
        establecer({ ...actual, acceso, negada: false });
    }).catch((error) => {
        if (esta !== generacion || actual.usuario !== usuario) return;
        // Solo si el servidor dice que no; un fallo de red o un reinicio del servidor no quita la sesión
        if (error instanceof ErrorServicio && (error.estado === 401 || error.estado === 403)) {
            if (!guardada()) establecer(VISITANTE);
            else establecer({ ...actual, acceso: null, negada: true });
        } else if (intento < ESPERAS.length) setTimeout(() => { if (esta === generacion) revisarAcceso(intento + 1); }, ESPERAS[intento]);
    });
}

let escuchando = false;
function escuchar() {
    if (escuchando || typeof window === 'undefined') return;
    escuchando = true;
    obtenerSupabase().then((supabase) => {
        supabase.auth.onAuthStateChange((evento, sesion) => {
            if (sesion) {
                const { id, email } = sesion.user;
                const otra = id !== actual.usuario;
                establecer({ usuario: id, correo: email ?? 'Cuenta activa', acceso: otra ? null : actual.acceso, negada: otra || evento === 'SIGNED_IN' ? false : actual.negada });
                // Fuera del aviso: consultar dentro de él vuelve a entrar al cliente de Supabase
                if (otra || !actual.acceso || Date.now() - accesoEn > VIGENCIA_ACCESO) setTimeout(revisarAcceso, 0);
                return;
            }
            // Sin sesión en el aviso pero guardada: no se pudo renovar (red); se conserva hasta que Supabase la cierre
            if (evento !== 'SIGNED_OUT' && guardada()) return;
            generacion++;
            establecer(VISITANTE);
        });
    }).catch(() => {
        // El servidor no responde: lo que se sabe se conserva y se vuelve a intentar
        escuchando = false;
        if (!guardada()) establecer(VISITANTE);
        setTimeout(escuchar, 8_000);
    });
}

function suscribir(avisar: () => void) {
    oyentes.add(avisar);
    escuchar();
    return () => { oyentes.delete(avisar); };
}
const leer = () => actual;

export function useSesionActual(): Sesion { return useSyncExternalStore(suscribir, leer, leer); }
/** undefined = todavía no se sabe; null = visitante; texto = id de la persona. */
export function useUsuario(): string | null | undefined { return useSesionActual().usuario; }
