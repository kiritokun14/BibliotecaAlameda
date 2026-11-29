import { useEffect, useState } from "react";
import { Link } from "react-router";
import { mensajeError } from "../../../servicios/api";
import { consultarMiRanking, guardarPrivacidadRanking } from "../../../servicios/progreso";
import type { EstadoInsignia } from "../../../servicios/insignias";

export default function CompartirInsignias({ insignias }: { insignias: EstadoInsignia[] }) {
    const [aviso, setAviso] = useState("");
    const [oculta, setOculta] = useState<boolean>();
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");
    const [intento, reintentar] = useState(0);

    useEffect(() => {
        let vigente = true;
        consultarMiRanking().then(({ miSemana }) => {
            if (vigente) setOculta(miSemana?.oculta);
        }).catch(e => { if (vigente) setError(mensajeError(e)); });
        return () => { vigente = false; };
    }, [intento]);

    async function cambiarPrivacidad(valor: boolean) {
        setError("");
        setGuardando(true);
        try {
            setOculta((await guardarPrivacidadRanking(valor)).oculta);
        } catch (e) {
            setError(mensajeError(e));
        } finally {
            setGuardando(false);
        }
    }

    const ganadas = insignias.filter(i => i.obtenida);

    async function compartir() {
        const texto = `Mis insignias en Biblioteca Alameda: ${ganadas.map(i => i.nombre).join(", ")}.`;
        const url = new URL("/#ranking-semanal", window.location.origin).href;
        try {
            if (navigator.share) await navigator.share({ title: "Mis insignias", text: texto, url });
            else {
                await navigator.clipboard.writeText(`${texto} ${url}`);
                setAviso("Insignias y enlace copiados.");
            }
        } catch (e) {
            if (!(e instanceof DOMException && e.name === "AbortError")) setAviso("No fue posible compartir las insignias.");
        }
    }

    return <>
        <div className="perfil-acciones">
            {ganadas.length > 0 && <button type="button" className="perfil-boton perfil-boton--chico" onClick={() => void compartir()}>Compartir mis insignias</button>}
            <Link to="/#ranking-semanal" className="perfil-boton perfil-boton--chico">Ver ranking semanal</Link>
        </div>
        {oculta !== undefined && <p>
            <label>
                <input type="checkbox" checked={oculta} disabled={guardando}
                    onChange={e => void cambiarPrivacidad(e.target.checked)} /> Ocultar mi posición del ranking
            </label>
        </p>}
        {error && <p role="alert">{error} {oculta === undefined && <button type="button" onClick={() => {
            setError("");
            reintentar(n => n + 1);
        }}>Reintentar</button>}</p>}
        {aviso && <p role="status">{aviso}</p>}
    </>;
}
