import { useEffect, useState } from "react";
import { consultarMiRanking, consultarRanking, type MiSemanaRanking, type RankingSemanal } from "../../../servicios/progreso";
import "./Ranking.css";

const fechas = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "UTC" });

function periodo(inicio: string, fin: string) {
    const desde = new Date(inicio);
    const hasta = new Date(fin);
    const diaInicial = desde.getUTCMonth() === hasta.getUTCMonth() ? desde.getUTCDate() : fechas.format(desde);
    return `Del ${diaInicial} al ${fechas.format(hasta)}`;
}

function TuSemana({ semana }: { semana: MiSemanaRanking }) {
    return <aside className="ranking-semana" aria-labelledby="mi-semana-titulo">
        <h3 id="mi-semana-titulo">Tu semana</h3>
        {semana.participaciones === 0 ? <p>Aún no tienes participaciones esta semana</p> : (
            <dl>
                {semana.puesto !== null && <div><dt>Puesto</dt><dd>{semana.puesto}</dd></div>}
                <div><dt>Participaciones verificadas</dt><dd>{semana.participaciones}</dd></div>
            </dl>
        )}
        {semana.oculta && <p>Tu posición está oculta en la clasificación pública.</p>}
    </aside>;
}

export default function Ranking({ sesion }: { sesion: boolean }) {
    const [resultado, setResultado] = useState<RankingSemanal | "error">();
    const [intento, reintentar] = useState(0);

    useEffect(() => {
        let vigente = true;
        (sesion ? consultarMiRanking() : consultarRanking()).then(datos => {
            if (vigente) setResultado(datos.inicio && datos.fin && datos.puestos.every(fila => fila.nombre?.trim()) ? datos : "error");
        }).catch(() => { if (vigente) setResultado("error"); });
        return () => { vigente = false; };
    }, [intento, sesion]);

    const datos = resultado === "error" ? undefined : resultado;
    const empate = datos?.puestos[1]?.puesto === 1;

    return (
        <section id="ranking-semanal" className="ranking-seccion" aria-labelledby="ranking-titulo">
            <div className="ranking-inicio">
                <header className="ranking-inicio__cabecera">
                    <h2 id="ranking-titulo">Ranking semanal</h2>
                    {datos && <p>{periodo(datos.inicio, datos.fin)}</p>}
                </header>
                <div className={datos?.miSemana ? "ranking-inicio__cuerpo ranking-inicio__cuerpo--personal" : "ranking-inicio__cuerpo"}>
                    {datos?.miSemana && <TuSemana semana={datos.miSemana} />}
                    <div className="ranking-tabla">
                        {!resultado ? <p role="status">Cargando ranking…</p>
                            : resultado === "error" ? (
                                <div role="alert">
                                    <p>No pudimos cargar el ranking.</p>
                                    <button type="button" className="boton-dorado boton-dorado--chico" onClick={() => {
                                        setResultado(undefined);
                                        reintentar(n => n + 1);
                                    }}>Reintentar</button>
                                </div>
                            ) : resultado.puestos.length ? (
                                <>
                                    {empate && <p className="ranking-tabla__empate">Empate en primer lugar</p>}
                                    <table aria-label="Clasificación semanal">
                                        <thead><tr><th scope="col">Puesto</th><th scope="col">Nombre</th>
                                            <th scope="col">Participaciones verificadas</th></tr></thead>
                                        <tbody>
                                            {resultado.puestos.map((fila, indice) => {
                                                const mia = !resultado.miSemana?.oculta && resultado.miSemana?.fila === indice + 1;
                                                return <tr key={indice} className={mia ? "ranking-tabla__mia" : undefined}>
                                                    <td><span className={fila.puesto === 1 ? "ranking-tabla__puesto ranking-tabla__puesto--primero" : "ranking-tabla__puesto"}>{fila.puesto}</span></td>
                                                    <th scope="row">{fila.nombre}{mia && <span className="ranking-tabla__tu">Tú</span>}</th>
                                                    <td>{fila.participaciones}</td>
                                                </tr>;
                                            })}
                                        </tbody>
                                    </table>
                                </>
                            ) : <p>Aún no hay participaciones verificadas esta semana.</p>}
                    </div>
                </div>
            </div>
        </section>
    );
}
