import { Link } from "react-router";
import { Chip } from "../credencial/piezas";
import { espaciosEvento, zonaPorNombreEspacio, zonas } from "../espacios/datos";
import { fotosDe } from "../espacios/fotos";
import type { FlujoPropuesta } from "../espacios/flujoPropuesta";
import { iconosSeccion } from "../perfil/iconos";

// Espacio de la propuesta (Aldahir, 1 dic 2026): la foto del lugar, su cupo, en qué va la solicitud y sus acciones.
// Sin espacio elegido, invita a verlos en el mapa. La solicitud del espacio es un trámite aparte, con su propio folio.
export default function EspacioPropuesta({ flujo }: { flujo: FlujoPropuesta }) {
    const nombre = flujo.datos.espacio;
    const zona = zonas.find((z) => z.nombre === nombre && espaciosEvento[z.id]) ?? zonaPorNombreEspacio(nombre);
    const evento = zona && espaciosEvento[zona.id];
    const foto = evento && fotosDe(evento.slug)[0];
    const elegir = (texto: string, llena = false) => (
        <Link to="/espacios?nueva=1" state={{ propuesta: flujo }} className={`perfil-boton perfil-boton--chico${llena ? "" : " perfil-boton--contorno"}`}>{texto}</Link>
    );
    if (!nombre) {
        return (
            <div className="pro-espacio pro-espacio--vacio">
                <span className="pro-espacio__insignia" aria-hidden="true"><img src={iconosSeccion.espacios} alt="" /></span>
                <div className="pro-espacio__textos">
                    <strong>Aún no eliges un espacio</strong>
                    <p>Puedes pedirlo desde el mapa, o la biblioteca lo define contigo.</p>
                </div>
                <div className="pro-espacio__acciones">{elegir("Elegir espacio", true)}</div>
            </div>
        );
    }
    return (
        <div className="pro-espacio">
            {foto ? <img className="pro-espacio__foto" src={foto.mini} alt="" />
                : <span className="pro-espacio__insignia" aria-hidden="true"><img src={iconosSeccion.espacios} alt="" /></span>}
            <div className="pro-espacio__textos" role="status">
                {flujo.folio ? <Chip color="dorado">Enviada a revisión</Chip> : <Chip color="verde">Espacio elegido</Chip>}
                <strong>{nombre}</strong>
                {zona && evento && <p>Hasta {evento.capacidad} personas, planta {zona.planta === "alta" ? "alta" : "baja"}</p>}
                {flujo.folio && <p>Folio de tu solicitud: <b>{flujo.folio}</b></p>}
            </div>
            <div className="pro-espacio__acciones">
                {flujo.folio && <Link to={`/espacios/solicitud/${encodeURIComponent(flujo.folio)}`} className="perfil-boton perfil-boton--chico">Ver solicitud</Link>}
                {elegir("Pedir otro espacio")}
            </div>
        </div>
    );
}
