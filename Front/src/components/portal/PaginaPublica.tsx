import { type CSSProperties, type ReactNode } from "react";
import { useLocation } from "react-router";
import "../../pages/publico/inicio/Inicio.css"; // fuentes, colores y botones del portal
import "./PaginaPublica.css";
import "./Uniforme.css"; // tarjetas simétricas y movimiento común de todo el portal
import "./Detalles.css"; // retoques: tamaño, franja y pie con los detalles del inicio de sesión
import { EncabezadoPortal, PiePortal } from "./Portal";
import Navegacion from "./Navegacion";
import BotonAsistente from "./BotonAsistente";
import { fotoFranja } from "./fotosFranja";
import circulo1 from "../../assets/comun/iconos/encabezado-circulo-1.svg";
import circulo2 from "../../assets/comun/iconos/encabezado-circulo-2.svg";

// Estructura que comparten las páginas públicas: franja, menú, contenido, pie y asistente.
// No pide sesión: cualquier visitante puede verlas (CA-01.1).
// alCambiarSesion es opcional: Inicio lo usa para ocultar "Crea tu cuenta" si ya hay sesión.
type PaginaPublicaProps = {
    children: ReactNode;
    alCambiarSesion?: (activa: boolean | null) => void;
};

// La posición al navegar la decide components/PosicionScroll.tsx (una sola vez para todo el sistema).
export default function PaginaPublica({ children, alCambiarSesion }: PaginaPublicaProps) {
    const { pathname } = useLocation();
    return (
        <div className="pagina-inicio pagina-publica" style={{ "--foto-franja": `url("${fotoFranja(pathname)}")` } as CSSProperties}>
            <a className="saltar-contenido" href="#contenido">Saltar al contenido</a>
            <EncabezadoPortal />
            <Navegacion alCambiarSesion={alCambiarSesion} />
            <main id="contenido" tabIndex={-1}>{children}</main>
            <PiePortal />
            <BotonAsistente />
        </div>
    );
}

type EncabezadoPublicoProps = {
    etiqueta: string;
    titulo: ReactNode; // ReactNode permite pintar una parte en dorado con <span>
    texto: string;
    icono?: string; // ícono verde de la sección: se dibuja en una insignia dorada al costado del título
};

// Franja verde con el título de cada página
export function EncabezadoPublico({ etiqueta, titulo, texto, icono }: EncabezadoPublicoProps) {
    return (
        <section className="encabezado-publico">
            <img className="encabezado-publico__circulo encabezado-publico__circulo--1" src={circulo1} alt="" />
            <img className="encabezado-publico__circulo encabezado-publico__circulo--2" src={circulo2} alt="" />
            <span className="etiqueta-inicio">
                <span className="punto-dorado" />
                {etiqueta}
            </span>
            {icono ? (
                <div className="encabezado-publico__titular">
                    <span className="encabezado-publico__insignia" style={{ "--icono": `url("${icono}")` } as CSSProperties} aria-hidden="true" />
                    <h1>{titulo}</h1>
                </div>
            ) : <h1>{titulo}</h1>}
            <p>{texto}</p>
        </section>
    );
}
