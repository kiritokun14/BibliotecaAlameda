import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { consultarMiRanking, consultarRanking, type MiSemanaRanking, type PuestoRanking, type RankingSemanal } from "../../../servicios/progreso";
import { Bloque, EncabezadoSeccion } from "./Bloque";
import "./Ranking.css";
import circulo1 from "../../../assets/inicio/cifras-circulo-1.svg";
import circulo2 from "../../../assets/inicio/cifras-circulo-2.svg";
import iconoEstrella from "../../../assets/perfil/menu-estrella.svg";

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

const PASOS = [
    { titulo: "Inscríbete", texto: "Elige un taller, un club o un evento de la agenda." },
    { titulo: "Asiste", texto: "El personal registra tu asistencia ese día." },
    { titulo: "Suma", texto: "Con tu credencial vigente, cada sesión cuenta." },
];

function Podio({ puestos, miFila }: { puestos: PuestoRanking[]; miFila: number | null }) {
    return (
        <ol className="ranking-podio" aria-label="Primeros lugares de la semana">
            {[0, 1, 2].map((i) => {
                const fila = puestos[i];
                // Sin persona en ese lugar, el escalón se queda esperando
                const lugar = fila ? Math.min(fila.puesto, 3) : i + 1;
                const mia = !!fila && miFila === i + 1;
                return (
                    <li key={i} className={`ranking-podio__lugar ranking-podio__lugar--orden-${i + 1} ranking-podio__lugar--${lugar}${fila ? "" : " ranking-podio__lugar--libre"}`}>
                        <span className="ranking-podio__avatar" aria-hidden="true">{fila?.nombre.trim().charAt(0).toUpperCase()}</span>
                        <p className="ranking-podio__nombre" title={fila?.nombre}>{fila?.nombre ?? "Lugar libre"}</p>
                        {mia && <span className="ranking-tu">Tú</span>}
                        {fila && <p className="ranking-podio__total">{participaciones(fila.participaciones)}</p>}
                        <span className="ranking-podio__escalon"><span className="solo-lectores">Lugar </span><strong>{fila?.puesto ?? i + 1}</strong></span>
                    </li>
                );
            })}
        </ol>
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
                        <span className="ranking-lista__nombre" title={fila.nombre}>{fila.nombre}</span>
                        {mia && <span className="ranking-tu">Tú</span>}
                        <span className="ranking-lista__barra" aria-hidden="true"><span style={{ "--avance": fila.participaciones / maximo } as CSSProperties} /></span>
                        <span className="ranking-lista__total"><strong>{fila.participaciones}</strong><span className="solo-lectores"> participaciones</span></span>
                    </li>
                );
            })}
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
    const puestos = datos?.puestos ?? [];
    const semana = datos?.miSemana;
    const miFila = semana && !semana.oculta ? semana.fila : null;
    const empate = puestos[1]?.puesto === 1;
    const texto = datos && `${periodo(datos.inicio, datos.fin)}${empate ? ". Hay empate en el primer lugar" : ""}`;

    return (
        <section id="ranking-semanal" className="seccion-inicio seccion-inicio--crema ranking-seccion">
            <Bloque tema="dorado" className="ranking" circulos={[circulo1, circulo2]}>
                <EncabezadoSeccion etiqueta="Ranking semanal" iconoEtiqueta={iconoEstrella}
                    titulo={<>Quienes más <span>participan</span></>} texto={texto} />

                {resultado === "error" ? (
                    <div className="ranking-aviso" role="alert">
                        <strong>No pudimos cargar el ranking</strong>
                        <p>Revisa tu conexión e inténtalo de nuevo.</p>
                        <button type="button" className="boton-dorado ranking-boton" onClick={() => { setResultado(undefined); reintentar(n => n + 1); }}>Reintentar</button>
                    </div>
                ) : (
                    <div className={`ranking-cuerpo${datos ? "" : " ranking-cuerpo--cargando"}`} aria-busy={!datos}>
                        {!datos && <p className="ranking-cargando" role="status">Cargando ranking…</p>}
                        <Podio puestos={puestos} miFila={miFila} />
                        <div className="ranking-lateral">
                            {puestos.length > 3 ? <Lista puestos={puestos} miFila={miFila} /> : <ComoSumar />}
                        </div>
                    </div>
                )}

                <div className="actividades-pie ranking-pie">
                    {semana ? <TuSemana semana={semana} /> : (
                        <p className="nota-ejemplo">{datos && !puestos.length ? "Aún no hay participaciones esta semana: el primer lugar puede ser tuyo." : "Cuentan las asistencias verificadas, de lunes a domingo."}</p>
                    )}
                    <Link to="/eventos" className="boton-dorado boton-dorado--chico ranking-boton">Participar en actividades</Link>
                </div>
            </Bloque>
        </section>
    );
}
