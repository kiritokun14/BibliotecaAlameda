import { consultarConMemoria, enMemoria, olvidarMemoria } from './consultas';
import { ErrorServicio, obtenerSupabase, pedirApi } from './api';
export interface DestinatarioAviso { id: string; nombre: string; telefono: string; recibirAvisosComunidad: boolean; recibirAvisosActividades: boolean; canalPreferido: string | null }
export type EstadoAviso = 'pendiente' | 'enviado' | 'entregado' | 'fallido';
export interface AvisoManual { id: string; usuarioId: string; titulo: string; cuerpoAviso: string; tipoAviso: string; estadoEnvio: EstadoAviso; creadoEn: string; version: number; destinatario: string; historial: { estado: EstadoAviso; actor: string; fecha: string; nota: string }[] }
export interface NuevoAvisoManual { id: string; usuarioId: string; titulo: string; cuerpoAviso: string; tipoAviso: string }
async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
    const { data, error } = await (await obtenerSupabase()).auth.getSession();
    if (error || !data.session) throw new ErrorServicio('Inicia sesión para atender avisos.', 401);
    if (opciones.method) olvidarMemoria();
    return pedirApi<T>('/avisos/whatsapp' + ruta, { ...opciones, headers: { Authorization: `Bearer ${data.session.access_token}` } });
}
export const buscarDestinatarios = (busqueda: string) => pedir<DestinatarioAviso[]>('/destinatarios?busqueda=' + encodeURIComponent(busqueda.trim()));
type ListaAvisos = { total: number; avisos: AvisoManual[] };
export const listarAvisos = (pagina = 0) => consultarConMemoria('avisos:' + pagina, () => pedir<ListaAvisos>('?desplazamiento=' + pagina * 20));
export const avisosEnMemoria = (pagina = 0) => enMemoria<ListaAvisos>('avisos:' + pagina);
export const crearAviso = (datos: NuevoAvisoManual) => pedir<AvisoManual>('', { method: 'POST', body: JSON.stringify(datos) });
export const prepararAviso = (id: string) => pedir<{ enlace: string }>('/' + encodeURIComponent(id) + '/preparar');
export const registrarResultadoAviso = (aviso: AvisoManual, estadoEnvio: EstadoAviso, nota: string) => pedir<AvisoManual>('/' + encodeURIComponent(aviso.id), { method: 'PATCH', body: JSON.stringify({ version: aviso.version, estadoEnvio, nota: nota.trim() }) });
export function estadosSiguientes(estado: EstadoAviso): EstadoAviso[] {
    return { pendiente: ['enviado', 'fallido'], enviado: ['entregado', 'fallido'], fallido: ['pendiente'], entregado: [] }[estado] as EstadoAviso[];
}
// Todos los avisos (hasta `maximo`), para contar por estado: el servidor los da de 20 en 20
export async function listarTodosLosAvisos(maximo = 100): Promise<ListaAvisos> {
    const primera = await listarAvisos(0);
    const avisos = [...primera.avisos];
    for (let pagina = 1; avisos.length < primera.total && pagina * 20 < maximo; pagina++) {
        const siguiente = await listarAvisos(pagina);
        if (!siguiente.avisos.length) break;
        avisos.push(...siguiente.avisos);
    }
    return { total: primera.total, avisos };
}
