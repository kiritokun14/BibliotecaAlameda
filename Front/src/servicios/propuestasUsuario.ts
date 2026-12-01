import type { DatosPropuesta } from '../pages/publico/proponer/datos';
import { imagenPorClave } from './imagenesActividad';
import { enviarPropuesta, type DatosPropuesta as EntradaServidor, type SolicitudAtencion } from './tramites';

export function leerDescripcionPropuesta(descripcion: string | null | undefined) {
    const [texto, pie = ''] = (descripcion ?? '').replace(/\r\n/g, '\n').split('\n\nDatos de la propuesta:');
    const lineas = pie.split('\n');
    const dato = (etiqueta: string) => lineas.find(linea => linea.startsWith(`${etiqueta}:`))?.slice(etiqueta.length + 1).trim() ?? '';
    const material = dato('Material solicitado');
    return { texto, dato, material: /^no especificado$/i.test(material) ? '' : material };
}

export function fechaHoyTepic(fecha = new Date()) {
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mazatlan', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(fecha);
    const valor = (tipo: string) => partes.find(p => p.type === tipo)!.value;
    return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

// Los datos complementarios se conservan como texto identificado en la descripción,
// porque el contrato vigente no tiene columnas independientes para esos campos.
export function adaptarPropuesta(datos: DatosPropuesta): EntradaServidor {
    return {
        tituloPropuesta: datos.titulo.trim(),
        descripcion: `${datos.descripcion.trim()}\n\nDatos de la propuesta:\nParticipantes estimados: ${datos.participantes}\nFecha propuesta: ${datos.fecha || 'Por acordar'}\nMaterial solicitado: ${datos.material.trim() || 'No especificado'}\nPersona responsable: ${datos.responsable.trim()}\nTeléfono de contacto: ${datos.telefono.trim()}${imagenPorClave(datos.imagen) ? `\nImagen elegida: ${datos.imagen}` : ''}`,
        tipoPropuesta: datos.tipo === 'club' ? 'Club' : 'Evento', publicoDirigido: datos.publico,
        necesidadEspacio: datos.espacio || 'Por acordar con la biblioteca',
        frecuenciaReunion: datos.tipo === 'club' ? 'Regularidad por acordar con la biblioteca' : 'Única',
        diasSolicitados: datos.fecha || 'Por acordar con la biblioteca',
        horarioSolicitado: datos.horaInicio && datos.horaFin ? `${datos.horaInicio} a ${datos.horaFin} (hora de Tepic)` : 'Por acordar con la biblioteca',
        abiertaAlPublico: datos.abiertaAlPublico, sinFinesDeLucro: datos.sinFinesDeLucro,
    };
}

export function registrarPropuestaUsuario(datos: DatosPropuesta) {
    return enviarPropuesta(adaptarPropuesta(datos));
}

// Editar: PUT /propuestas/{id}/corregir; hoy la base solo lo admite en borrador o con cambios pedidos.
export function editarPropuestaUsuario(datos: DatosPropuesta, anterior: SolicitudAtencion, motivoCambio: string) {
    return enviarPropuesta(adaptarPropuesta(datos), anterior, motivoCambio);
}
