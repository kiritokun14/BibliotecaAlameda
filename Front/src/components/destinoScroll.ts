// Regla de dónde queda la página al navegar (PosicionScroll.tsx). Aparte para poder probarla.
export type DestinoScroll = "arriba" | "ancla" | "regreso" | "seccion" | "quieto";

// Páginas cuyo menú cambia de sección sin cambiar de página
const CON_SECCIONES = ["mi-perfil", "acerca"];
const seccionDe = (ruta: string) => ruta.split("/")[1] ?? "";

export function destinoScroll({ desde, hacia, hash, regreso }: { desde: string | null; hacia: string; hash: string; regreso: boolean }): DestinoScroll {
    if (regreso && desde === null) return hash ? "ancla" : "regreso"; // al abrir o recargar
    if (hash) return "ancla";
    if (desde === hacia) return "quieto"; // filtros, pestañas y parámetros
    if (regreso) return "regreso";
    if (desde !== null && seccionDe(desde) === seccionDe(hacia) && CON_SECCIONES.includes(seccionDe(hacia))) return "seccion";
    return "arriba";
}
