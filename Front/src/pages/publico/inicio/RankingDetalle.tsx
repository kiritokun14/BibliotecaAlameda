import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { Medalla } from "../../../components/portal/Insignias";
import { INSIGNIAS, insigniasDePuesto, type EstadoInsignia } from "../../../servicios/insignias";
import type { PuestoRanking, RankingSemanal } from "../../../servicios/progreso";
import "./RankingDetalle.css";

// «Ver todo» del ranking (rehecha el 30 nov 2026): la tabla de la semana con las insignias de cada persona, que se abre
// para ver cuáles son, y la colección de insignias con su avance y quién las tiene.
// De otras personas solo se muestra lo que el servidor manda o lo que sus participaciones garantizan (insigniasDePuesto).
export type VistaRanking = "lugares" | "insignias";

const participaciones = (n: number) => `${n} ${n === 1 ? "participación" : "participaciones"}`;
const TONOS = ["verde", "guinda", "dorado", "pizarra"] as const;
const tonoDe = (nombre: string) => TONOS[[...nombre].reduce((suma, letra) => suma + letra.charCodeAt(0), 0) % TONOS.length];

// Días que quedan de la semana, contando hoy (hora de Tepic)
function quedan(fin?: string) {
    if (!fin) return "";
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mazatlan" });
    const dias = Math.round((Date.parse(fin) - Date.parse(hoy)) / 86_400_000);
    return dias < 0 ? "" : dias === 0 ? "Termina hoy" : dias === 1 ? "Queda 1 día" : `Quedan ${dias} días`;
}

function Avatar({ nombre }: { nombre: string }) {
    return <span className={`rv-avatar rv-avatar--${tonoDe(nombre)}`} aria-hidden="true">{nombre.trim().charAt(0).toUpperCase()}</span>;
}

function Fila({ fila, mia, insignias, orden, abierta, alAbrir }: {
    fila: PuestoRanking; mia: boolean; insignias: EstadoInsignia[]; orden: number; abierta: boolean; alAbrir: () => void;
}) {
    const id = `rv-insignias-${orden}`;
    return (
        <li className={`rv-fila rv-fila--${Math.min(fila.puesto, 4)}${mia ? " rv-fila--mia" : ""}${abierta ? " rv-fila--abierta" : ""}`} style={{ "--orden": orden } as CSSProperties}>
            <button type="button" className="rv-fila__boton" aria-expanded={abierta} aria-controls={id} onClick={alAbrir}>
                <span className="rv-fila__puesto">{fila.puesto}</span>
                <Avatar nombre={fila.nombre} />
                <span className="rv-fila__nombre">{fila.nombre}{mia && <span className="rv-tu">Tú</span>}
                    <small>{participaciones(fila.participaciones)}</small></span>
                <span className="rv-fila__medallas" aria-hidden="true">
                    {insignias.slice(0, 4).map((i) => <Medalla key={i.id} insignia={i} tamano={34} />)}
                    {insignias.length > 4 && <span className="rv-fila__mas">+{insignias.length - 4}</span>}
                </span>
                <span className="rv-fila__flecha" aria-hidden="true" />
                <span className="solo-lectores">{insignias.length === 1 ? "1 insignia" : `${insignias.length} insignias`}</span>
            </button>
            {abierta && (
                <ul id={id} className="rv-logros">
                    {insignias.map((i, n) => (
                        <li key={i.id} style={{ "--orden": n } as CSSProperties}>
                            <Medalla insignia={i} tamano={52} />
                            <div><strong>{i.nombre}</strong><span>{i.regla}</span></div>
                        </li>
                    ))}
                    {!insignias.length && <li className="rv-logros__nada">Aún no desbloquea insignias.</li>}
                </ul>
            )}
        </li>
    );
}

// Colección: el avance, la insignia más cercana y todas las demás, con quién las tiene del ranking
function Coleccion({ insignias, sesion, quienes }: { insignias: EstadoInsignia[]; sesion: boolean; quienes: (id: string) => string[] }) {
    const ganadas = insignias.filter((i) => i.obtenida);
    const siguiente = insignias.filter((i) => !i.obtenida).sort((a, b) => b.avance - a.avance)[0];
    const orden = [...ganadas, ...insignias.filter((i) => !i.obtenida).sort((a, b) => b.avance - a.avance)];
    return (
        <>
            {sesion ? (
                <div className="rv-avance">
                    <span className="rv-avance__aro" style={{ "--parte": ganadas.length / insignias.length } as CSSProperties}><strong>{ganadas.length}</strong><small>de {insignias.length}</small></span>
                    <div className="rv-avance__textos">
                        <strong>{ganadas.length === insignias.length ? "Tienes toda la colección" : ganadas.length ? "Vas muy bien" : "Tu colección empieza aquí"}</strong>
                        {siguiente && <p>Tu siguiente insignia: <b>{siguiente.nombre}</b>. {siguiente.regla}</p>}
                        {siguiente && (
                            <span className="rv-barra" role="progressbar" aria-valuemin={0} aria-valuemax={siguiente.meta} aria-valuenow={siguiente.valor} aria-label={`${siguiente.nombre}: ${siguiente.valor} de ${siguiente.meta}`}>
                                <span style={{ width: `${Math.max(siguiente.avance, 3)}%` }} /><small>{siguiente.valor} de {siguiente.meta}</small>
                            </span>
                        )}
                    </div>
                    {siguiente && <Medalla insignia={siguiente} tamano={64} />}
                </div>
            ) : (
                <div className="rv-aviso">
                    <p>Estas son las insignias que puedes ganar. Inicia sesión para ver las que ya desbloqueaste.</p>
                    <Link to="/iniciar-sesion">Iniciar sesión</Link>
                </div>
            )}
            <ul className="rv-coleccion">
                {orden.map((i, n) => {
                    const nombres = quienes(i.id);
                    return (
                        <li key={i.id} className={`rv-insignia${i.obtenida ? " rv-insignia--ganada" : sesion ? " rv-insignia--bloqueada" : ""}`} style={{ "--orden": n } as CSSProperties}>
                            <span className="rv-insignia__medalla"><Medalla insignia={sesion ? i : { ...i, obtenida: true }} tamano={78} /></span>
                            <strong>{i.nombre}</strong>
                            <p>{i.obtenida ? i.descripcion : i.regla}</p>
                            {i.obtenida ? <span className="rv-insignia__estado">Desbloqueada</span>
                                : sesion && <span className="rv-barra rv-barra--chica" role="progressbar" aria-valuemin={0} aria-valuemax={i.meta} aria-valuenow={i.valor} aria-label={`${i.nombre}: ${i.valor} de ${i.meta}`}><span style={{ width: `${i.avance}%` }} /><small>{i.valor} de {i.meta}</small></span>}
                            {nombres.length > 0 && (
                                <span className="rv-insignia__quienes" title={nombres.join(", ")}>
                                    <span aria-hidden="true">{nombres.slice(0, 3).map((nombre, k) => <Avatar key={k} nombre={nombre} />)}</span>
                                    {nombres.length === 1 ? `La tiene ${nombres[0]}` : `La tienen ${nombres.length} del ranking`}
                                </span>
                            )}
                        </li>
                    );
                })}
            </ul>
        </>
    );
}

export default function RankingDetalle({ datos, periodo, sesion, insignias, errorInsignias, alReintentar, vistaInicial, alCerrar }: {
    datos?: RankingSemanal; periodo: string; sesion: boolean; insignias: EstadoInsignia[] | null; errorInsignias: boolean;
    alReintentar: () => void; vistaInicial: VistaRanking; alCerrar: () => void;
}) {
    const ventana = useRef<HTMLDialogElement>(null);
    const [vista, setVista] = useState<VistaRanking>(vistaInicial);
    const [abierta, setAbierta] = useState<number | null>(null);
    useEffect(() => {
        const dialogo = ventana.current;
        if (!dialogo) return;
        if (!dialogo.open) dialogo.showModal(); // atrapa el foco y cierra con Esc; al quitarse del documento se cierra solo
        const antes = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = antes; };
    }, []);

    const puestos = datos?.puestos ?? [];
    const semana = datos?.miSemana;
    const esMia = (i: number) => sesion && !!semana && !semana.oculta && semana.fila === i + 1;
    // De quien tiene la sesión se conocen todas; de los demás, las que se pueden asegurar
    const mias = sesion && insignias ? insignias.filter((i) => i.obtenida) : null;
    const deFila = (fila: PuestoRanking, i: number) => (esMia(i) && mias ? mias : insigniasDePuesto(fila));
    const quienes = (id: string) => puestos.filter((fila, i) => deFila(fila, i).some((x) => x.id === id)).map((fila) => fila.nombre);
    const fuera = !!semana && semana.puesto !== null && (semana.fila === null || semana.oculta);
    const resta = quedan(datos?.fin);

    return createPortal(
        <dialog ref={ventana} className="ranking-ventana" aria-labelledby="ranking-ventana-titulo" onClose={alCerrar}
            onClick={(e) => { if (e.target === e.currentTarget) alCerrar(); }}>
            <div className="ranking-ventana__caja">
                <header className="rv-cabeza">
                    <span className="rv-cabeza__medallas" aria-hidden="true">
                        {[INSIGNIAS[4], INSIGNIAS[7], INSIGNIAS[3]].map((i, n) => <Medalla key={i.id} insignia={{ ...i, obtenida: true, avance: 100, valor: i.meta }} tamano={n === 1 ? 62 : 46} />)}
                    </span>
                    <div className="rv-cabeza__textos">
                        <h2 id="ranking-ventana-titulo">Ranking de la Alameda</h2>
                        <p>{periodo}</p>
                    </div>
                    {resta && <span className="rv-cabeza__resta">{resta}</span>}
                    <button type="button" className="rv-cerrar" aria-label="Cerrar" onClick={alCerrar}>
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
                    </button>
                </header>
                <div className="rv-vistas" role="group" aria-label="Qué ver">
                    <button type="button" aria-pressed={vista === "lugares"} onClick={() => setVista("lugares")}>Clasificación</button>
                    <button type="button" aria-pressed={vista === "insignias"} onClick={() => setVista("insignias")}>Insignias</button>
                </div>
                <div className="rv-contenido" key={vista}>
                    {vista === "lugares" ? (
                        puestos.length ? (
                            <ol className="rv-lista">
                                {puestos.map((fila, i) => (
                                    <Fila key={i} fila={fila} mia={esMia(i)} insignias={deFila(fila, i)} orden={i}
                                        abierta={abierta === i} alAbrir={() => setAbierta(abierta === i ? null : i)} />
                                ))}
                            </ol>
                        ) : <div className="rv-vacio"><Medalla insignia={{ ...INSIGNIAS[7], obtenida: true, avance: 100, valor: INSIGNIAS[7].meta }} tamano={84} /><strong>El primer lugar está libre</strong><p>Aún no hay participaciones verificadas esta semana. Asiste a una actividad y aparecerás aquí.</p></div>
                    ) : insignias ? <Coleccion insignias={insignias} sesion={sesion} quienes={quienes} />
                        : errorInsignias ? <div className="rv-vacio" role="alert"><strong>No pudimos cargar tus insignias</strong><button type="button" onClick={alReintentar}>Reintentar</button></div>
                            : <p className="rv-vacio" role="status">Cargando tus insignias…</p>}
                </div>
                {vista === "lugares" && fuera && semana && (
                    <div className="rv-tulugar">
                        <span className="rv-fila__puesto">{semana.puesto}</span>
                        <p><strong>Tu lugar</strong>{participaciones(semana.participaciones)}{semana.oculta ? ", no apareces en la lista pública" : ""}</p>
                        <span className="rv-fila__medallas" aria-hidden="true">{mias?.slice(0, 4).map((i) => <Medalla key={i.id} insignia={i} tamano={34} />)}</span>
                    </div>
                )}
                <footer className="rv-pie">
                    <p>{vista === "lugares" ? "Toca a una persona para ver sus insignias." : "Las insignias se ganan con asistencias verificadas."}</p>
                    {sesion ? <Link to="/mi-perfil/progreso">Ver mi progreso</Link> : <Link to="/eventos">Participar en actividades</Link>}
                </footer>
            </div>
        </dialog>,
        document.body,
    );
}
