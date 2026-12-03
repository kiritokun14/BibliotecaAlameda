// Datos del Resumen de Administración (2 dic 2026, Aldahir: «mejora el resumen»). Antes, quien administra veía pendientes
// de ejemplo y, al quitar la Bitácora de ejemplo (Roberto), un lateral vacío. Ahora lee lo real de cada área que la cuenta
// puede abrir: contenidos por autorizar, avisos por WhatsApp sin enviar o fallidos, mensajes sin atender, solicitudes de
// credencial por revisar y el estado de las cuentas. Si un servicio no responde, se dice en su lugar sin inventar cifras.
// Las piezas que lo muestran están en administracion.tsx. Las reglas puras (filas, cifras) se prueban en tests/resumenAdministracion.test.ts.
import { useEffect, useState } from "react";
import { mensajeError } from "../../../servicios/api";
import { listarRevision, type ContenidoRevision } from "../../../servicios/publicacion";
import { listarTodosLosAvisos, type AvisoManual } from "../../../servicios/avisos";
import { listarCasos, type Caso } from "../../../servicios/atencionComunidad";
import { listarTramites, type SolicitudAtencion } from "../../../servicios/tramites";
import { listarCuentas, type CuentaResumen } from "../../../servicios/cuentasAtencion";
import type { NombreIcono } from "./iconos";
import type { TonoEstado } from "./datos";

export type EstadoFuente = "cargando" | "listo" | "error" | "sin-permiso";
export type Fuente<T> = { estado: EstadoFuente; total: number; items: T[]; error: string };
export type DatosAdministracion = {
    contenidos: Fuente<ContenidoRevision>;
    avisos: Fuente<AvisoManual>;
    contactos: Fuente<Caso>;
    credenciales: Fuente<SolicitudAtencion>;
    cuentas: Fuente<CuentaResumen>;
};
export type PermisosAdministracion = Record<keyof DatosAdministracion, boolean>;

export const RUTAS_ADMIN = {
    contenidos: "/admin/contenidos/revision",
    avisos: "/admin/atencion/avisos",
    contactos: "/admin/atencion/contactos",
    credenciales: "/admin/atencion/credenciales",
    cuentas: "/admin/administracion/cuentas",
} as const;
// Cuántas cuentas se revisan para las cifras (el servidor da hasta 100 por consulta)
export const CUENTAS_REVISADAS = 100;

const inicial = <T,>(permitido: boolean): Fuente<T> => ({ estado: permitido ? "cargando" : "sin-permiso", total: 0, items: [], error: "" });

export function useAdministracion(activo: boolean, permisos: PermisosAdministracion): DatosAdministracion {
    const [d, setD] = useState<DatosAdministracion>(() => ({
        contenidos: inicial(permisos.contenidos), avisos: inicial(permisos.avisos), contactos: inicial(permisos.contactos),
        credenciales: inicial(permisos.credenciales), cuentas: inicial(permisos.cuentas),
    }));
    const clave = JSON.stringify(permisos);
    useEffect(() => {
        if (!activo) return;
        const p = JSON.parse(clave) as PermisosAdministracion;
        let vigente = true;
        function cargar<K extends keyof DatosAdministracion>(k: K, pedir: () => Promise<{ total: number; items: DatosAdministracion[K]["items"] }>) {
            if (!p[k]) return;
            pedir().then((r) => { if (vigente) setD((x) => ({ ...x, [k]: { estado: "listo", total: r.total, items: r.items, error: "" } })); })
                .catch((e) => { if (vigente) setD((x) => ({ ...x, [k]: { ...x[k], estado: "error", error: mensajeError(e) } })); });
        }
        cargar("contenidos", () => listarRevision("en_revision", "", 0, 20).then((r) => ({ total: r.total, items: r.contenidos })));
        cargar("avisos", () => listarTodosLosAvisos().then((r) => ({ total: r.total, items: r.avisos })));
        cargar("contactos", () => listarCasos(false, "recibido", 1).then((r) => ({ total: r.total, items: r.items })));
        cargar("credenciales", () => listarTramites("credencial", false, 0, "recibida", "").then((r) => ({ total: r.total, items: r.solicitudes })));
        cargar("cuentas", () => listarCuentas("", 0, CUENTAS_REVISADAS).then((r) => ({ total: r.total, items: r.cuentas })));
        return () => { vigente = false; };
    }, [activo, clave]);
    return d;
}

// ---------- Reglas puras ----------

export type AreaAdmin = "contenidos" | "avisos" | "contactos" | "credenciales";
export type FilaAdmin = {
    id: string; area: AreaAdmin; titulo: string; detalle: string; desde: string;
    chip: { texto: string; tono: TonoEstado }; urgente: boolean; ruta: string; icono: NombreIcono; accion: string;
};
export const NOMBRE_AREA_ADMIN: Record<AreaAdmin, string> = { contenidos: "Contenidos", avisos: "Avisos", contactos: "Mensajes", credenciales: "Credenciales" };
const TIPOS_CONTENIDO: Record<string, string> = { noticia: "Noticia", resena: "Reseña", acerca: "Acerca de", memoria: "Memoria pública", servicio: "Servicio", programa: "Programa", recurso: "Recurso" };
const nombrePersona = (p?: { nombres: string; primerApellido: string }) => (p ? `${p.nombres} ${p.primerApellido}` : "Solicitud sin nombre");

// Una sola lista: primero lo que requiere acción (avisos fallidos, mensajes sin atender, credenciales sin revisar) y, dentro
// de cada grupo, lo que lleva más tiempo esperando
export function filasAdministracion(d: DatosAdministracion): FilaAdmin[] {
    const filas: FilaAdmin[] = [
        ...d.contenidos.items.map<FilaAdmin>((c) => ({
            id: `c-${c.folio}`, area: "contenidos", titulo: c.titulo || "Sin título", detalle: `${TIPOS_CONTENIDO[c.tipo] ?? c.tipo} de ${c.autor}`,
            desde: c.enviadoEn ?? c.actualizadoEn, chip: { texto: "Por autorizar", tono: "dorado" }, urgente: false,
            ruta: `${RUTAS_ADMIN.contenidos}/${encodeURIComponent(c.folio)}`, icono: "revision", accion: "Revisar",
        })),
        ...d.avisos.items.filter((a) => a.estadoEnvio === "fallido" || a.estadoEnvio === "pendiente").map<FilaAdmin>((a) => {
            const fallido = a.estadoEnvio === "fallido";
            return {
                id: `a-${a.id}`, area: "avisos", titulo: a.titulo, detalle: `Aviso para ${a.destinatario}`, desde: a.creadoEn,
                chip: fallido ? { texto: "No se entregó", tono: "guinda" } : { texto: "Por enviar", tono: "dorado" }, urgente: fallido,
                ruta: `${RUTAS_ADMIN.avisos}?aviso=${encodeURIComponent(a.id)}`, icono: "aviso", accion: fallido ? "Reintentar" : "Enviar",
            };
        }),
        ...d.contactos.items.map<FilaAdmin>((c) => ({
            id: `m-${c.id}`, area: "contactos", titulo: c.nombreRemitente, detalle: /sugerencia/i.test(c.asunto) ? "Sugerencia" : "Mensaje de contacto",
            desde: c.creadoEn, chip: { texto: "Sin atender", tono: "guinda" }, urgente: true,
            ruta: RUTAS_ADMIN.contactos, icono: "mensajes", accion: "Atender",
        })),
        ...d.credenciales.items.map<FilaAdmin>((s) => ({
            id: `s-${s.id}`, area: "credenciales", titulo: nombrePersona(s.perfil), detalle: s.tipoSolicitud === "renovacion" ? "Renovación de credencial" : "Credencial por primera vez",
            desde: s.creadaEn, chip: { texto: "Por revisar", tono: "guinda" }, urgente: true,
            ruta: `${RUTAS_ADMIN.credenciales}/${encodeURIComponent(s.id)}`, icono: "credencial", accion: "Atender",
        })),
    ];
    return filas.sort((a, b) => (a.urgente === b.urgente ? a.desde.localeCompare(b.desde) : a.urgente ? -1 : 1));
}

export function cifrasAvisos(avisos: AvisoManual[]) {
    const n = (e: AvisoManual["estadoEnvio"]) => avisos.filter((a) => a.estadoEnvio === e).length;
    return { pendientes: n("pendiente"), enviados: n("enviado"), entregados: n("entregado"), fallidos: n("fallido") };
}

export function cifrasCuentas(cuentas: CuentaResumen[]) {
    return {
        personal: cuentas.filter((c) => (c.roles ?? []).some((r) => r.rolCodigo !== "usuario")).length,
        porActivar: cuentas.filter((c) => c.estatus === "activo" && !c.correoConfirmado).length,
        suspendidas: cuentas.filter((c) => c.estatus !== "activo").length,
    };
}

// Lo que hay por atender y lo que pide acción ya, con los totales del servidor (no solo lo que trae la primera página)
export function cifrasAdministracion(d: DatosAdministracion) {
    const avisos = cifrasAvisos(d.avisos.items);
    const listo = (f: Fuente<unknown>) => f.estado === "listo";
    return {
        porAutorizar: listo(d.contenidos) ? d.contenidos.total : 0,
        avisosPendientes: avisos.pendientes,
        avisosFallidos: avisos.fallidos,
        sinAtender: listo(d.contactos) ? d.contactos.total : 0,
        porRevisar: listo(d.credenciales) ? d.credenciales.total : 0,
        get total() { return this.porAutorizar + this.avisosPendientes + this.avisosFallidos + this.sinAtender + this.porRevisar; },
        get urgentes() { return this.avisosFallidos + this.sinAtender + this.porRevisar; },
    };
}

const fuentes = (d: DatosAdministracion) => [d.contenidos, d.avisos, d.contactos, d.credenciales];
export const cargandoAdministracion = (d: DatosAdministracion) => fuentes(d).some((f) => f.estado === "cargando");
// Ninguna fuente de pendientes respondió: no se puede decir «Estás al día»
export const sinDatosAdministracion = (d: DatosAdministracion) => !fuentes(d).some((f) => f.estado === "listo" || f.estado === "cargando");

export function textoAdministracion(d: DatosAdministracion) {
    const c = cifrasAdministracion(d);
    if (cargandoAdministracion(d) && c.total === 0) return "Revisando lo que tienes por atender en cada área…";
    if (sinDatosAdministracion(d)) return "No pudimos revisar tus pendientes: los servicios no respondieron.";
    if (c.total === 0) return "Estás al día: no hay contenidos, avisos, mensajes ni solicitudes esperando.";
    const partes = [
        c.porAutorizar && `${c.porAutorizar} ${c.porAutorizar === 1 ? "contenido por autorizar" : "contenidos por autorizar"}`,
        c.avisosFallidos && `${c.avisosFallidos} ${c.avisosFallidos === 1 ? "aviso que no se entregó" : "avisos que no se entregaron"}`,
        c.avisosPendientes && `${c.avisosPendientes} ${c.avisosPendientes === 1 ? "aviso por enviar" : "avisos por enviar"}`,
        c.sinAtender && `${c.sinAtender} ${c.sinAtender === 1 ? "mensaje sin atender" : "mensajes sin atender"}`,
        c.porRevisar && `${c.porRevisar} ${c.porRevisar === 1 ? "credencial por revisar" : "credenciales por revisar"}`,
    ].filter(Boolean) as string[];
    const lista = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0];
    return `Tienes ${lista}. Empieza por lo que requiere acción.`;
}

// Lo que muestra cada acceso rápido de estas áreas
export function estadoAccesoAdministracion(ruta: string, d: DatosAdministracion): { texto: string; tono: TonoEstado } | null {
    const c = cifrasAdministracion(d);
    const fuente = (Object.keys(RUTAS_ADMIN) as (keyof typeof RUTAS_ADMIN)[]).find((k) => RUTAS_ADMIN[k] === ruta);
    if (!fuente || fuente === "cuentas") return null;
    const f = d[fuente];
    if (f.estado === "cargando") return { texto: "Revisando…", tono: "gris" };
    if (f.estado !== "listo") return f.estado === "error" ? { texto: "Sin conexión", tono: "gris" } : null;
    if (fuente === "contenidos") return c.porAutorizar ? { texto: `${c.porAutorizar} por autorizar`, tono: "dorado" } : { texto: "Al día", tono: "verde" };
    if (fuente === "avisos") {
        if (c.avisosFallidos) return { texto: `${c.avisosFallidos} sin entregar`, tono: "guinda" };
        return c.avisosPendientes ? { texto: `${c.avisosPendientes} por enviar`, tono: "dorado" } : { texto: "Al día", tono: "verde" };
    }
    if (fuente === "contactos") return c.sinAtender ? { texto: `${c.sinAtender} sin atender`, tono: "guinda" } : { texto: "Al día", tono: "verde" };
    return c.porRevisar ? { texto: `${c.porRevisar} por revisar`, tono: "guinda" } : { texto: "Al día", tono: "verde" };
}
