// Fotos de la biblioteca que se pueden elegir para una actividad (carrusel de «Propón una actividad»).
// La clave es lo que se guarda: en la propuesta va en el pie de la descripción («Imagen elegida: clave») y, al
// publicarse, en actividad.imagen (Supabase/imagen_actividad.sql). Si se agrega una foto, agregar su clave en ambos lados.
import salaLectura from '../assets/comun/fotos/actividad-club.webp';
import acervoSolon from '../assets/comun/fotos/actividad-evento.webp';
import areaInfantil from '../assets/comun/fotos/actividad-taller.webp';
import recepcion from '../assets/comun/fotos/actividad-visita.webp';
import estanteriaCircular from '../assets/comun/fotos/foto-biblioteca.webp';
import vistaJardin from '../assets/comun/fotos/noticia-1.webp';
import pasilloAcervo from '../assets/comun/fotos/noticia-2.webp';
import mesasInfantiles from '../assets/comun/fotos/noticia-3.webp';
import acervoVentanal from '../assets/comun/fotos/cuenta-foto.webp';

export type ImagenActividad = { clave: string; foto: string; texto: string };

export const imagenesActividad: ImagenActividad[] = [
    { clave: 'sala-lectura', foto: salaLectura, texto: 'Sala de lectura' },
    { clave: 'acervo-solon', foto: acervoSolon, texto: 'Acervo y letrero Solón Argüello' },
    { clave: 'area-infantil', foto: areaInfantil, texto: 'Área infantil con adornos' },
    { clave: 'mesas-infantiles', foto: mesasInfantiles, texto: 'Mesas de colores del área infantil' },
    { clave: 'estanteria-circular', foto: estanteriaCircular, texto: 'Estantería circular' },
    { clave: 'recepcion', foto: recepcion, texto: 'Recepción y estanterías' },
    { clave: 'pasillo-acervo', foto: pasilloAcervo, texto: 'Pasillo del acervo' },
    { clave: 'acervo-ventanal', foto: acervoVentanal, texto: 'Acervo junto al ventanal' },
    { clave: 'vista-jardin', foto: vistaJardin, texto: 'Vista al jardín' },
];

const porClave = new Map(imagenesActividad.map((i) => [i.clave, i]));

export function imagenPorClave(clave: string | null | undefined): ImagenActividad | undefined {
    return clave ? porClave.get(clave) : undefined;
}

// La foto elegida para la actividad o, si no eligió (o la clave ya no existe), la de respaldo de su tipo.
export function fotoDeActividad(clave: string | null | undefined, respaldo: string): string {
    return imagenPorClave(clave)?.foto ?? respaldo;
}
