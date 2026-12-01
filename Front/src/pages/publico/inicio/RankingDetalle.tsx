import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { GaleriaInsignias } from "../../../components/portal/Insignias";
import type { EstadoInsignia } from "../../../servicios/insignias";
import type { RankingSemanal } from "../../../servicios/progreso";
import "./RankingDetalle.css";

// «Ver todo» del ranking: la clasificación completa de la semana y las insignias con su detalle.
// Las insignias son las de la persona con sesión (cada quien ve solo las suyas); sin sesión se ve el catálogo y cómo se ganan.
export type VistaRanking = "lugares" | "insignias";

export default function RankingDetalle({ datos, periodo, sesion, insignias, errorInsignias, alReintentar, vistaInicial, alCerrar }: {
    datos?: RankingSemanal; periodo: string; sesion: boolean; insignias: EstadoInsignia[] | null; errorInsignias: boolean;
    alReintentar: () => void; vistaInicial: VistaRanking; alCerrar: () => void;
}) {
    const ventana = useRef<HTMLDialogElement>(null);
    const [vista, setVista] = useState<VistaRanking>(vistaInicial);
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
    const maximo = Math.max(1, ...puestos.map((p) => p.participaciones));
    return createPortal(
        <dialog ref={ventana} className="ranking-ventana" aria-labelledby="ranking-ventana-titulo" onClose={alCerrar}
            onClick={(e) => { if (e.target === e.currentTarget) alCerrar(); }}>
            <div className="ranking-ventana__caja">
                <header className="ranking-ventana__cabeza">
                    <div>
                        <h2 id="ranking-ventana-titulo">Ranking e insignias</h2>
                        <p>{periodo}</p>
                    </div>
                    <button type="button" className="ranking-ventana__cerrar" aria-label="Cerrar" onClick={alCerrar}>
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
                    </button>
                </header>
                <div className="ranking-ventana__vistas" role="group" aria-label="Qué ver">
                    <button type="button" aria-pressed={vista === "lugares"} onClick={() => setVista("lugares")}>Clasificación</button>
                    <button type="button" aria-pressed={vista === "insignias"} onClick={() => setVista("insignias")}>Insignias</button>
                </div>
                <div className={`ranking-ventana__contenido${sesion ? "" : " ranking-ventana__contenido--visitante"}`} key={vista}>
                    {vista === "lugares" ? (
                        puestos.length ? <>
                            <ol className="ranking-tabla">
                                {puestos.map((fila, i) => {
                                    const mia = !!semana && !semana.oculta && semana.fila === i + 1;
                                    return (
                                        <li key={i} className={`ranking-tabla__fila ranking-tabla__fila--${Math.min(fila.puesto, 4)}${mia ? " ranking-tabla__fila--mia" : ""}`}>
                                            <span className="ranking-tabla__puesto">{fila.puesto}</span>
                                            <span className="ranking-tabla__nombre">{fila.nombre}{mia && <span className="ranking-tu">Tú</span>}</span>
                                            <span className="ranking-tabla__barra" aria-hidden="true"><span style={{ width: `${(fila.participaciones / maximo) * 100}%` }} /></span>
                                            <span className="ranking-tabla__total">{fila.participaciones} {fila.participaciones === 1 ? "participación" : "participaciones"}</span>
                                        </li>
                                    );
                                })}
                            </ol>
                            {semana && semana.puesto !== null && (semana.fila === null || semana.oculta) && (
                                <p className="ranking-ventana__nota">Tu semana: lugar {semana.puesto}, con {semana.participaciones} {semana.participaciones === 1 ? "participación" : "participaciones"}.{semana.oculta ? " No apareces en la lista pública." : ""}</p>
                            )}
                        </> : <div className="ranking-ventana__vacio"><strong>El primer lugar está libre</strong><p>Aún no hay participaciones verificadas esta semana. Asiste a una actividad y aparecerás aquí.</p></div>
                    ) : (
                        <>
                            {!sesion && (
                                <div className="ranking-ventana__aviso">
                                    <p>Estas son las insignias que puedes ganar. Inicia sesión para ver las que ya desbloqueaste.</p>
                                    <Link to="/iniciar-sesion">Iniciar sesión</Link>
                                </div>
                            )}
                            {insignias ? <GaleriaInsignias insignias={insignias} />
                                : errorInsignias ? <div className="ranking-ventana__vacio" role="alert"><strong>No pudimos cargar tus insignias</strong><button type="button" onClick={alReintentar}>Reintentar</button></div>
                                    : <p className="ranking-ventana__vacio" role="status">Cargando tus insignias…</p>}
                        </>
                    )}
                </div>
                <footer className="ranking-ventana__pie">
                    <p>Cuentan las asistencias verificadas por el personal.</p>
                    {sesion ? <Link to="/mi-perfil/progreso">Ver mi progreso</Link> : <Link to="/eventos">Participar en actividades</Link>}
                </footer>
            </div>
        </dialog>,
        document.body,
    );
}
