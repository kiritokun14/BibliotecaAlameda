import { useEffect, useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router";
import { destinoScroll } from "./destinoScroll";

// Posición de la página al navegar: UN solo lugar para todo el sistema (30 nov 2026).
// - Página nueva (enlace o redirección): arriba, siempre.
// - Otra sección de Mi perfil o de Acerca de: se queda donde estabas; si ibas más abajo, al inicio del contenido.
// - Atrás y adelante (o recargar): donde la dejaste.
// - Con #ancla: en ese elemento.
// - Cambios en la misma página (filtros, pestañas, ?parámetros): no se mueve nada.
// El contenido llega después (código y datos), así que la posición se sostiene un momento, hasta que la persona se mueva.
const ALMACEN = "posiciones-scroll";
const MAXIMO = 60;

const posiciones: Map<string, number> = (() => {
    try { return new Map(JSON.parse(sessionStorage.getItem(ALMACEN) ?? "[]") as [string, number][]); } catch { return new Map(); }
})();
let claveActual = "";
function guardar() {
    try { sessionStorage.setItem(ALMACEN, JSON.stringify([...posiciones].slice(-MAXIMO))); } catch { /* almacenamiento no disponible */ }
}

let anterior: string | null = null; // última dirección (pathname)
let soltarActual: (() => void) | null = null;

// Pone la página en `objetivo()` y la sostiene hasta 1.5 s por si el contenido aún está llegando; cualquier gesto la suelta
function sostener(objetivo: () => number | null) {
    soltarActual?.();
    let vigente = true;
    const hasta = performance.now() + 1500;
    const gestos = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const soltar = () => { vigente = false; gestos.forEach((g) => window.removeEventListener(g, soltar)); if (soltarActual === soltar) soltarActual = null; };
    gestos.forEach((g) => window.addEventListener(g, soltar, { passive: true }));
    soltarActual = soltar;
    const paso = () => {
        if (!vigente) return;
        const y = objetivo();
        if (y !== null && Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" });
        if (performance.now() < hasta) requestAnimationFrame(paso); else soltar();
    };
    paso();
}

export default function PosicionScroll() {
    const { pathname, hash, key } = useLocation();
    const tipo = useNavigationType();

    useEffect(() => {
        const previa = history.scrollRestoration;
        history.scrollRestoration = "manual"; // el navegador la restauraba antes de que llegara el contenido y quedaba abajo
        const alMover = () => { if (claveActual) posiciones.set(claveActual, Math.round(window.scrollY)); };
        window.addEventListener("scroll", alMover, { passive: true });
        window.addEventListener("pagehide", guardar);
        return () => { history.scrollRestoration = previa; window.removeEventListener("scroll", alMover); window.removeEventListener("pagehide", guardar); };
    }, []);

    useLayoutEffect(() => {
        const desde = anterior;
        const yaEstaba = claveActual === key && desde === pathname;
        anterior = pathname;
        claveActual = key;
        if (yaEstaba) return; // doble montaje en desarrollo
        const destino = destinoScroll({ desde, hacia: pathname, hash, regreso: tipo === "POP" });
        if (destino === "quieto") return;
        if (destino === "arriba") { sostener(() => 0); return; }
        if (destino === "ancla") {
            sostener(() => {
                const elemento = document.getElementById(decodeURIComponent(hash.slice(1)));
                if (!elemento) return null;
                const margen = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
                return Math.max(0, Math.round(elemento.getBoundingClientRect().top + window.scrollY - margen));
            });
            return;
        }
        if (destino === "regreso") {
            const y = posiciones.get(key) ?? 0;
            sostener(() => Math.min(y, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));
            return;
        }
        // Otra sección de la misma página: al inicio del contenido solo si la persona iba más abajo
        requestAnimationFrame(() => {
            const encabezado = document.querySelector("main#contenido > *");
            if (!encabezado) return;
            const barra = document.querySelector(".navegacion")?.getBoundingClientRect().height ?? 0;
            const inicio = Math.max(0, Math.round(encabezado.getBoundingClientRect().bottom + window.scrollY - barra));
            if (window.scrollY > inicio) window.scrollTo({ top: inicio, behavior: "instant" });
        });
    }, [pathname, hash, key, tipo]);
    return null;
}
