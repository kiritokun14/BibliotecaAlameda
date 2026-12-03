import { describe, expect, it } from 'vitest';
import { cifrasAdministracion, cifrasAvisos, cifrasCuentas, estadoAccesoAdministracion, filasAdministracion, sinDatosAdministracion, textoAdministracion, type DatosAdministracion } from '../src/pages/admin/resumen/datosAdministracion';
import type { AvisoManual } from '../src/servicios/avisos';

const vacia = { estado: 'listo' as const, total: 0, items: [], error: '' };
const aviso = (id: string, estadoEnvio: AvisoManual['estadoEnvio'], creadoEn: string): AvisoManual => ({
    id, usuarioId: 'u', titulo: `Aviso ${id}`, cuerpoAviso: 'Hola', tipoAviso: 'atencion', estadoEnvio, creadoEn, version: 1, destinatario: 'Ana', historial: [],
});
function datos(cambios: Partial<DatosAdministracion> = {}): DatosAdministracion {
    return { contenidos: vacia, avisos: vacia, contactos: vacia, credenciales: vacia, cuentas: vacia, ...cambios } as DatosAdministracion;
}

describe('Resumen de Administración', () => {
    it('sin nada pendiente dice que está al día', () => {
        expect(cifrasAdministracion(datos()).total).toBe(0);
        expect(textoAdministracion(datos())).toMatch(/Estás al día/);
    });

    it('ordena primero lo que requiere acción y, dentro, lo más antiguo', () => {
        const d = datos({
            avisos: { ...vacia, total: 3, items: [aviso('a', 'pendiente', '2026-11-01T10:00:00Z'), aviso('b', 'fallido', '2026-11-20T10:00:00Z'), aviso('c', 'entregado', '2026-11-02T10:00:00Z')] },
            contactos: { ...vacia, total: 1, items: [{ id: 'm1', nombreRemitente: 'Luis', asunto: 'Contacto', cuerpoMensaje: '', correoContacto: null, creadoEn: '2026-11-10T10:00:00Z', estadoAtencion: 'recibido' } as never] },
        });
        const filas = filasAdministracion(d);
        expect(filas.map((f) => f.id)).toEqual(['m-m1', 'a-b', 'a-a']); // el entregado no aparece
        expect(filas[1]).toMatchObject({ urgente: true, accion: 'Reintentar', ruta: '/admin/atencion/avisos?aviso=b' });
    });

    it('cuenta los avisos por estado y las urgencias con los totales del servidor', () => {
        const items = [aviso('a', 'pendiente', 'x'), aviso('b', 'fallido', 'x'), aviso('c', 'entregado', 'x'), aviso('d', 'enviado', 'x')];
        expect(cifrasAvisos(items)).toEqual({ pendientes: 1, enviados: 1, entregados: 1, fallidos: 1 });
        const c = cifrasAdministracion(datos({ avisos: { ...vacia, total: 4, items }, contactos: { ...vacia, total: 7, items: [] } }));
        expect(c.total).toBe(9);
        expect(c.urgentes).toBe(8);
    });

    it('no inventa cifras si ningún servicio respondió', () => {
        const error = { estado: 'error' as const, total: 0, items: [], error: 'sin conexión' };
        const d = datos({ contenidos: error, avisos: error, contactos: error, credenciales: error });
        expect(sinDatosAdministracion(d)).toBe(true);
        expect(textoAdministracion(d)).toMatch(/No pudimos revisar/);
        expect(estadoAccesoAdministracion('/admin/atencion/avisos', d)).toEqual({ texto: 'Sin conexión', tono: 'gris' });
    });

    it('cuenta las cuentas del personal, por activar y suspendidas', () => {
        const cuenta = (estatus: 'activo' | 'inactivo', correoConfirmado: boolean, rol: string) =>
            ({ id: rol, nombres: 'A', primerApellido: 'B', segundoApellido: null, estatus, correo: 'a@b', correoConfirmado, roles: [{ rolCodigo: rol }] });
        expect(cifrasCuentas([cuenta('activo', true, 'administrador'), cuenta('activo', false, 'usuario'), cuenta('inactivo', true, 'usuario')]))
            .toEqual({ personal: 1, porActivar: 1, suspendidas: 1 });
    });
});
