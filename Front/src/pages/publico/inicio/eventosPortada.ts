// Tarjeta de la portada de Inicio: muestra, una tras otra, las próximas actividades publicadas.
// Los datos salen de la agenda pública real (GET /actividades/publicas), igual que la sección «Actividades».
import type { ActividadPublica } from "../../../servicios/actividades";
import { fechaTexto } from "../eventos/datosAgenda";
import type { TipoActividad } from "./datos";
import { ahoraTepic, sesionVigente, type Ahora } from "../../../servicios/vigenciaActividades";
import fotoTaller from "../../../assets/comun/fotos/actividad-taller.webp";
import fotoCultural from "../../../assets/comun/fotos/actividad-evento.webp";
import fotoActividad from "../../../assets/comun/fotos/actividad-club.webp";
import { fotoDeActividad, imagenPorClave } from "../../../servicios/imagenesActividad";

export type EventoPortada = {
    id: string;
    tipo: TipoActividad;
    titulo: string;
    cuando: string; // «Sáb 14 nov · 11:00 h»
    imagen: string;
    fecha: string; // AAAA-MM-DD, para el bloque de fecha de la tarjeta
    hora: string; // «17:00», o vacío si no tiene
    elegida?: boolean; // la foto la eligió quien propuso la actividad: no se cambia al repartir
};

// TODO backend: las actividades todavía no tienen imagen propia (no hay campo en /actividades/publicas).
// Mientras, cada tipo usa una foto real de la biblioteca; cuando exista el campo, se usa el de la actividad.
export const IMAGEN_TIPO: Record<TipoActividad, string> = {
    Taller: fotoTaller,
    "Agenda cultural": fotoCultural,
    Actividad: fotoActividad,
};

// Cada cuánto cambia la tarjeta (milisegundos)
export const INTERVALO_PORTADA = 6000;

// Mismo criterio que la sección «Actividades» de Inicio
export function tipoPortada(tipo: string): TipoActividad {
    if (tipo === "Taller") return "Taller";
    if (["Presentación", "Exposición"].includes(tipo)) return "Agenda cultural";
    return "Actividad";
}

const FOTOS = [fotoTaller, fotoActividad, fotoCultural];

// Cada evento usa la foto de su tipo, salvo que sea la misma del evento anterior (o, para el último, la del primero,
// porque la portada vuelve a empezar): entonces toma otra, para que la foto cambie siempre junto con la tarjeta.
// La foto elegida en la propuesta (elegida) se respeta siempre.
export function repartirImagenes(eventos: EventoPortada[]): EventoPortada[] {
    const usadas: string[] = [];
    return eventos.map((evento, i) => {
        if (evento.elegida) { usadas.push(evento.imagen); return evento; }
        const evitar = [usadas[i - 1], i === eventos.length - 1 && i > 1 ? usadas[0] : undefined];
        const opciones = [evento.imagen, ...FOTOS];
        const imagen = opciones.find((f) => !evitar.includes(f)) ?? evento.imagen;
        usadas.push(imagen);
        return { ...evento, imagen };
    });
}

// Solo las actividades que todavía no terminan (con su próxima sesión vigente), de la más próxima a la más lejana.
// «hoy» se conserva por compatibilidad; lo que decide es la hora de fin de cada sesión (hora de Tepic).
export function eventosPortada(actividades: ActividadPublica[], hoy: string, ahora: Ahora = ahoraTepic()): EventoPortada[] {
    return repartirImagenes(actividades
        .map((a) => {
            const sesion = sesionVigente(a, ahora);
            const fecha = sesion?.fecha ?? "";
            const inicio = (sesion?.inicio ?? "").slice(0, 5);
            return { a, fecha, inicio };
        })
        .filter(({ fecha }) => Boolean(fecha) && fecha >= hoy)
        .sort((x, y) => x.fecha.localeCompare(y.fecha) || x.inicio.localeCompare(y.inicio))
        .map(({ a, fecha, inicio }) => {
            const tipo = tipoPortada(a.tipo);
            return {
                id: a.folio,
                tipo,
                titulo: a.nombre,
                cuando: inicio ? `${fechaTexto(fecha)} · ${inicio} h` : fechaTexto(fecha),
                fecha,
                hora: inicio,
                imagen: fotoDeActividad(a.imagen, IMAGEN_TIPO[tipo]),
                ...(imagenPorClave(a.imagen) ? { elegida: true } : {}),
            };
        }));
}
