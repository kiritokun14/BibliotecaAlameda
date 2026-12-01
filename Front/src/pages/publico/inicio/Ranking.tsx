import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { consultarMiProgreso, consultarMiRanking, consultarRanking, rankingEnMemoria, type MiSemanaRanking, type PuestoRanking, type RankingSemanal } from "../../../servicios/progreso";
import { insigniasDe, insigniasDelResumen, type EstadoInsignia } from "../../../servicios/insignias";
import { Medalla } from "../../../components/portal/Insignias";
import { Bloque, EncabezadoSeccion } from "./Bloque";
import type { VistaRanking } from "./RankingDetalle";
import "./Ranking.css";
import circulo1 from "../../../assets/inicio/cifras-circulo-1.svg";
import circulo2 from "../../../assets/inicio/cifras-circulo-2.svg";
import iconoEstrella from "../../../assets/perfil/menu-estrella.svg";

// La ventana «Ver todo» solo se descarga al abrirla
const RankingDetalle = lazy(() => import("./RankingDetalle"));
const CATALOGO = insigniasDe({ asistencias: 0, clubes: 0, talleres: 0, credencial: 0, propuestas: 0 });

// Ranking semanal del inicio: un bloque dorado como los demás (mismo alto y separación).
// Izquierda: podio con los tres primeros. Derecha: del cuarto al décimo; si todavía no hay tantos, cómo se suma.
// Abajo: «Tu semana» con sesión, o la invitación a participar. Los empates comparten lugar y alto del escalón.
const fechas = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "UTC" });

function periodo(inicio: string, fin: string) {
    const desde = new Date(inicio);
    const hasta = new Date(fin);
    const diaInicial = desde.getUTCMonth() === hasta.getUTCMonth() ? desde.getUTCDate() : fechas.format(desde);
    return `Semana del ${diaInicial} al ${fechas.format(hasta)}`;
}

const participaciones = (n: number) => `${n} ${n === 1 ? "participación" : "participaciones"}`;

const sinMovimiento = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Cuenta de 0 al total cuando la persona aparece en su escalón (solo lo visual: el texto completo va para lectores de pantalla)
function Contador({ hasta, activo, espera }: { hasta: number; activo: boolean; espera: number }) {
    const [valor, setValor] = useState(0);
    useEffect(() => {
        if (!activo || sinMovimiento()) return;
        let cuadro = 0;
        const inicio = performance.now() + espera;
        const paso = (ahora: number) => {
            const avance = Math.min(1, Math.max(0, (ahora - inicio) / 900));
            setValor(Math.round(hasta * (1 - (1 - avance) ** 3)));
            if (avance < 1) cuadro = requestAnimationFrame(paso);
        };
        cuadro = requestAnimationFrame(paso);
        return () => cancelAnimationFrame(cuadro);
    }, [activo, hasta, espera]);
    const visto = activo && !sinMovimiento() ? valor : hasta;
    return <><span aria-hidden="true">{participaciones(visto)}</span><span className="solo-lectores">{participaciones(hasta)}</span></>;
}

// Confeti: una ráfaga al coronar al primer lugar y unas piezas que siguen cayendo despacio (posiciones fijas, sin azar)
const COLORES = ["#e6d194", "#d9778f", "#fffdf8", "#c9a24a", "#7fc4b0"];
const RAFAGA = Array.from({ length: 26 }, (_, i) => {
    const angulo = (i / 26) * Math.PI * 2 + (i % 3) * 0.2;
    const fuerza = 90 + ((i * 37) % 110);
    return { x: Math.cos(angulo) * fuerza * 1.35, y: Math.sin(angulo) * fuerza - 50, giro: (i * 97) % 720 - 360, color: COLORES[i % 5], espera: (i % 5) * 25, ancho: 6 + (i % 3) * 2 };
});
const LLUVIA = Array.from({ length: 14 }, (_, i) => ({ x: (i * 61) % 100, espera: -((i * 1.3) % 9), dura: 7 + (i % 5), giro: 360 + (i % 4) * 180, color: COLORES[i % 5], ancho: 5 + (i % 3) * 2 }));
function Confeti() {
    return (
        <div className="ranking-confeti" aria-hidden="true">
            {LLUVIA.map((c, i) => <i key={i} className="ranking-confeti__cae" style={{ left: `${c.x}%`, width: c.ancho, background: c.color, animationDelay: `${c.espera}s`, animationDuration: `${c.dura}s`, "--giro": `${c.giro}deg` } as CSSProperties} />)}
            {RAFAGA.map((c, i) => <i key={`r${i}`} className="ranking-confeti__salta" style={{ width: c.ancho, background: c.color, "--x": `${c.x}px`, "--y": `${c.y}px`, "--giro": `${c.giro}deg`, "--tarde": `${c.espera}ms` } as CSSProperties} />)}
        </div>
    );
}

const PASOS = [
    { titulo: "Inscríbete", texto: "Elige un taller, un club o un evento de la agenda." },
    { titulo: "Asiste", texto: "El personal registra tu asistencia ese día." },
    { titulo: "Suma", texto: "Con tu credencial vigente, cada sesión cuenta." },
];

// La corona del primer lugar (dibujada aquí: no está en el catálogo de íconos)
function Corona() {
    return (
        <svg className="ranking-corona" viewBox="0 0 64 44" aria-hidden="true">
            <path d="M6 38 2 12l15 10L32 3l15 19 15-10-4 26Z" fill="#e6d194" stroke="#c9a24a" strokeWidth="2" strokeLinejoin="round" />
            <path d="M6 38h52v4H6Z" fill="#c9a24a" />
            <circle cx="32" cy="27" r="4" fill="#9b2247" /><circle cx="17" cy="30" r="3" fill="#1f6b5c" /><circle cx="47" cy="30" r="3" fill="#1f6b5c" />
            <circle cx="32" cy="4" r="3.5" fill="#fffdf8" /><circle cx="3" cy="12" r="2.6" fill="#fffdf8" /><circle cx="61" cy="12" r="2.6" fill="#fffdf8" />
        </svg>
    );
}

function Podio({ puestos, miFila, visto }: { puestos: PuestoRanking[]; miFila: number | null; visto: boolean }) {
    return (
        <div className="ranking-escenario">
        <Confeti />
        <ol className="ranking-podio" aria-label="Primeros lugares de la semana">
            {[0, 1, 2].map((i) => {
                const fila = puestos[i];
                // Sin persona en ese lugar, el escalón se queda esperando
                const lugar = fila ? Math.min(fila.puesto, 3) : i + 1;
                const mia = !!fila && miFila === i + 1;
                return (
                    <li key={i} className={`ranking-podio__lugar ranking-podio__lugar--orden-${i + 1} ranking-podio__lugar--${lugar}${fila ? "" : " ranking-podio__lugar--libre"}`}>
                        {lugar === 1 && <Corona />}
                        <span className="ranking-podio__avatar" aria-hidden="true">{fila?.nombre.trim().charAt(0).toUpperCase()}</span>
                        <p className="ranking-podio__nombre" title={fila?.nombre}>{fila?.nombre ?? (i === 0 ? "¿Serás tú?" : "Lugar libre")}</p>
                        {mia && <span className="ranking-tu">Tú</span>}
                        {fila && <p className="ranking-podio__total"><Contador hasta={fila.participaciones} activo={visto} espera={[1100, 700, 300][i]} /></p>}
                        <span className="ranking-podio__escalon"><span className="solo-lectores">Lugar </span><strong>{fila?.puesto ?? i + 1}</strong></span>
                    </li>
                );
            })}
        </ol>
        </div>
    );
}

function Lista({ puestos, miFila }: { puestos: PuestoRanking[]; miFila: number | null }) {
    const maximo = Math.max(1, ...puestos.map((p) => p.participaciones));
    return (
        <ol className="ranking-lista" start={4} aria-label="Lugares siguientes">
            {puestos.slice(3).map((fila, i) => {
                const mia = miFila === i + 4;
                return (
                    <li key={i} className={`ranking-lista__fila${mia ? " ranking-lista__fila--mia" : ""}`}>
                        <span className="ranking-lista__puesto">{fila.puesto}</span>
                        <span className="ranking-lista__inicial" aria-hidden="true">{fila.nombre.trim().charAt(0).toUpperCase()}</span>
                        <span className="ranking-lista__nombre" title={fila.nombre}>{fila.nombre}</span>
                        {mia && <span className="ranking-tu">Tú</span>}
                        <span className="ranking-lista__barra" aria-hidden="true"><span style={{ "--avance": fila.participaciones / maximo } as CSSProperties} /></span>
                        <span className="ranking-lista__total"><strong>{fila.participaciones}</strong><span className="solo-lectores"> participaciones</span></span>
                    </li>
                );
            })}
            {puestos.length < 8 && (
                <li className="ranking-lista__invita">
                    <strong>Todavía hay lugares</strong>
                    <span>Asiste a una actividad esta semana y aparece aquí.</span>
                </li>
            )}
        </ol>
    );
}

function ComoSumar() {
    return (
        <div className="ranking-pasos">
            <h3>Así se gana un lugar</h3>
            <ol>
                {PASOS.map((paso, i) => (
                    <li key={paso.titulo}>
                        <span className="ranking-pasos__numero" aria-hidden="true">{i + 1}</span>
                        <div><strong>{paso.titulo}</strong><p>{paso.texto}</p></div>
                    </li>
                ))}
            </ol>
        </div>
    );
}

function TuSemana({ semana }: { semana: MiSemanaRanking }) {
    return (
        <div className="ranking-semana">
            <strong className="ranking-semana__titulo">Tu semana</strong>
            {semana.participaciones === 0 ? <span>Aún no tienes participaciones</span> : <>
                {semana.puesto !== null && <span>Lugar {semana.puesto}</span>}
                <span>{participaciones(semana.participaciones)}</span>
            </>}
            {semana.oculta && <span>No apareces en la lista pública</span>}
        </div>
    );
}

// Medallas en el pie: las desbloqueadas (o las primeras del catálogo, sin sesión). Abre la ventana en «Insignias».
function TiraInsignias({ insignias, sesion, alAbrir }: { insignias: EstadoInsignia[] | null; sesion: boolean; alAbrir: () => void }) {
    if (!insignias) return null;
    const ganadas = insignias.filter((i) => i.obtenida);
    const muestra = (ganadas.length ? ganadas : insignias).slice(0, 4);
    const texto = !sesion ? `${insignias.length} insignias por ganar` : ganadas.length ? `${ganadas.length} de ${insignias.length} insignias` : "Gana tu primera insignia";
    return (
        <button type="button" className="ranking-insignias" onClick={alAbrir}>
            <span className="ranking-insignias__medallas" aria-hidden="true">{muestra.map((i) => <Medalla key={i.id} insignia={sesion ? i : { ...i, obtenida: true }} tamano={30} />)}</span>
            {texto}
        </button>
    );
}

const completo = (datos: RankingSemanal) => Boolean(datos.inicio && datos.fin && datos.puestos.every((fila) => fila.nombre?.trim()));

export default function Ranking({ sesion }: { sesion: boolean }) {
    // Se pinta al instante lo último que se sabe; la consulta ya salió al abrir Inicio. Con sesión se suma «Tu semana».
    const [publico, setPublico] = useState<RankingSemanal | "error" | undefined>(rankingEnMemoria);
    const [propio, setPropio] = useState<RankingSemanal>();
    const [intento, reintentar] = useState(0);
    const seccion = useRef<HTMLElement>(null);
    const [visto, setVisto] = useState(() => typeof IntersectionObserver === "undefined"); // ya entró en pantalla: se levanta el podio
    const [enPantalla, setEnPantalla] = useState(visto); // fuera de pantalla, las animaciones se detienen

    useEffect(() => {
        if (!seccion.current || typeof IntersectionObserver === "undefined") return;
        const observador = new IntersectionObserver(([e]) => {
            setEnPantalla(e.isIntersecting);
            if (e.intersectionRatio >= 0.3) setVisto(true);
        }, { threshold: [0, 0.3] });
        observador.observe(seccion.current);
        return () => observador.disconnect();
    }, []);
    useEffect(() => {
        let vigente = true;
        consultarRanking().then((datos) => { if (vigente) setPublico(completo(datos) ? datos : "error"); })
            .catch(() => { if (vigente) setPublico((antes) => (antes && antes !== "error" ? antes : "error")); });
        return () => { vigente = false; };
    }, [intento]);
    useEffect(() => {
        if (!sesion) return;
        let vigente = true;
        consultarMiRanking().then((datos) => { if (vigente && completo(datos)) setPropio(datos); }).catch(() => undefined); // sin «Tu semana», queda el público
        return () => { vigente = false; setPropio(undefined); };
    }, [intento, sesion]);

    // Insignias de la persona con sesión: se piden cuando la sección se acerca
    const [ganadas, setGanadas] = useState<EstadoInsignia[] | "error">();
    const [intentoInsignias, setIntentoInsignias] = useState(0);
    const [ventana, setVentana] = useState<VistaRanking | null>(null);
    const pedirInsignias = sesion && enPantalla;
    useEffect(() => {
        if (!pedirInsignias) return;
        let vigente = true;
        consultarMiProgreso().then((p) => { if (vigente) setGanadas(insigniasDelResumen(p.resumen)); })
            .catch(() => { if (vigente) setGanadas((antes) => (Array.isArray(antes) ? antes : "error")); });
        return () => { vigente = false; };
    }, [pedirInsignias, intentoInsignias]);
    useEffect(() => { if (!sesion) return () => undefined; return () => setGanadas(undefined); }, [sesion]); // al salir no queda nada de la cuenta

    const resultado = (sesion ? propio : undefined) ?? publico;
    const datos = resultado === "error" ? undefined : resultado;
    const puestos = datos?.puestos ?? [];
    const semana = datos?.miSemana;
    const miFila = semana && !semana.oculta ? semana.fila : null;
    const empate = puestos[1]?.puesto === 1;
    const texto = datos && `${periodo(datos.inicio, datos.fin)}${empate ? ". Hay empate en el primer lugar" : ""}`;

    return (
        <section id="ranking-semanal" ref={seccion} className="seccion-inicio seccion-inicio--crema ranking-seccion">
            <Bloque tema="dorado" className={`ranking ${!datos ? "" : visto ? "ranking--visto" : "ranking--espera"}${enPantalla ? "" : " ranking--pausa"}`} circulos={[circulo1, circulo2]}>
                <EncabezadoSeccion etiqueta="Ranking semanal" iconoEtiqueta={iconoEstrella}
                    titulo={<>Quienes más <span>participan</span></>} texto={texto} />

                {resultado === "error" ? (
                    <div className="ranking-aviso" role="alert">
                        <strong>No pudimos cargar el ranking</strong>
                        <p>Revisa tu conexión e inténtalo de nuevo.</p>
                        <button type="button" className="boton-dorado ranking-boton" onClick={() => { setPublico(undefined); reintentar(n => n + 1); }}>Reintentar</button>
                    </div>
                ) : (
                    <div className={`ranking-cuerpo${datos ? "" : " ranking-cuerpo--cargando"}`} aria-busy={!datos}>
                        {!datos && <p className="ranking-cargando" role="status">Cargando ranking…</p>}
                        <Podio puestos={puestos} miFila={miFila} visto={visto && !!datos} />
                        <div className="ranking-lateral">
                            {puestos.length > 3 ? <Lista puestos={puestos} miFila={miFila} /> : <ComoSumar />}
                        </div>
                    </div>
                )}

                <div className="actividades-pie ranking-pie">
                    {semana ? <TuSemana semana={semana} /> : (
                        <p className="nota-ejemplo">{datos && !puestos.length ? "Aún no hay participaciones esta semana: el primer lugar puede ser tuyo." : "Cuentan las asistencias verificadas, de lunes a domingo."}</p>
                    )}
                    <div className="ranking-acciones">
                        <TiraInsignias insignias={sesion ? (Array.isArray(ganadas) ? ganadas : null) : CATALOGO} sesion={sesion} alAbrir={() => setVentana("insignias")} />
                        <button type="button" className="boton-dorado boton-dorado--chico ranking-boton ranking-boton--todo" onClick={() => setVentana("lugares")}>Ver todo</button>
                        <Link to="/eventos" className="boton-dorado boton-dorado--chico ranking-boton">Participar en actividades</Link>
                    </div>
                </div>
                {ventana && (
                    <Suspense fallback={null}>
                        <RankingDetalle datos={datos} periodo={datos ? periodo(datos.inicio, datos.fin) : ""} sesion={sesion} vistaInicial={ventana}
                            insignias={sesion ? (Array.isArray(ganadas) ? ganadas : null) : CATALOGO} errorInsignias={ganadas === "error"}
                            alReintentar={() => { setGanadas(undefined); setIntentoInsignias((n) => n + 1); }} alCerrar={() => setVentana(null)} />
                    </Suspense>
                )}
            </Bloque>
        </section>
    );
}
