import { Link } from "react-router";
import "./Portal.css";
import logoMexico from "../../assets/comun/logos/logo-gobierno-mexico.webp";
import logoNayarit from "../../assets/comun/logos/logo-nayarit-blanco.png";
import logoTecnm from "../../assets/comun/logos/logo-tecnm-blanco.webp";
import logoIttepic from "../../assets/comun/logos/logo-ittepic.webp";
import facebookGrande from "../../assets/portal/red-facebook-30.svg";
import instagramGrande from "../../assets/portal/red-instagram-30.svg";
import whatsappGrande from "../../assets/portal/red-whatsapp-30.svg";

// Encabezado y pie institucionales del portal público (Inicio, Catálogo, Servicios...).
// Las pantallas de acceso no los usan: llevan sus propios logos sobre la foto (AccesoLayout).

// Facebook es la página oficial (Aldahir, 21 nov 2026). TODO: confirmar Instagram y WhatsApp; mientras tanto no enlazan.
const redes: { nombre: string; clase: string; iconoGrande: string; enlace?: string }[] = [
    { nombre: "Facebook", clase: "facebook", iconoGrande: facebookGrande, enlace: "https://www.facebook.com/BibliotecaSolonArguello" },
    { nombre: "Instagram", clase: "instagram", iconoGrande: instagramGrande },
    { nombre: "WhatsApp", clase: "whatsapp", iconoGrande: whatsappGrande },
];

// Instituciones que colaboran (solo en el pie)
function LogosColaboradores() {
    return (
        <>
            <img src={logoTecnm} alt="Tecnológico Nacional de México" className="logo-tecnm" width="61" height="36" />
            <span className="logo-ittepic"><img src={logoIttepic} alt="Instituto Tecnológico de Tepic" width="36" height="36" /></span>
        </>
    );
}

// Créditos del pie (roles indicados por Aldahir, 30 nov 2026). Para agregar un perfil, pon su dirección en `linkedin`.
const equipo: { nombre: string; iniciales: string; rol: string; lider?: boolean; linkedin?: string }[] = [
    { nombre: "Jesús Aldahir Hernández Medina", iniciales: "AH", rol: "Full stack developer", lider: true, linkedin: "https://www.linkedin.com/in/jes%C3%BAs-aldahir-hern%C3%A1ndez-medina-623ab1448/" },
    { nombre: "Luis Ángel González Fránquez", iniciales: "LG", rol: "Backend developer", linkedin: "https://www.linkedin.com/in/luis-angel-gonz%C3%A1lez-fr%C3%A1nquez-3929083b2/" },
    { nombre: "Roberto López Águila", iniciales: "RL", rol: "Backend developer", linkedin: "https://www.linkedin.com/in/roberto-l%C3%B3pez-5a35bb3a7" },
    { nombre: "Stephanie Yamilé Díaz García", iniciales: "SD", rol: "Backend developer", linkedin: "https://mx.linkedin.com/in/stephanie-yamil%C3%A9-d%C3%ADaz-garc%C3%ADa-02305b1a4" },
    { nombre: "Valeria Benitez Gonzales", iniciales: "VB", rol: "Backend developer", linkedin: "https://www.linkedin.com/in/valeria-benitez-5b93512a6/" },
];

function IconoLinkedin() {
    return (
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path fill="currentColor" d="M5.3 8.6H1.9V22h3.4V8.6ZM3.6 2.3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM22 14.6c0-4-2.1-5.9-5-5.9-2.3 0-3.3 1.3-3.9 2.2V8.6H9.7V22h3.4v-7.5c0-2 .4-3.9 2.8-3.9 2.4 0 2.5 2.2 2.5 4V22H22v-7.4Z" />
        </svg>
    );
}

function Creditos() {
    return (
        <section className="pie-creditos" aria-labelledby="pie-creditos-titulo">
            <div className="pie-creditos__titulo">
                <h2 id="pie-creditos-titulo">Equipo de desarrollo</h2>
                <p>En colaboración con el Instituto Tecnológico de Tepic</p>
            </div>
            <ul className="pie-creditos__lista">
                {equipo.map(({ nombre, iniciales, rol, lider, linkedin }) => {
                    const contenido = (
                        <>
                            <span className="pie-creditos__iniciales" aria-hidden="true">{iniciales}</span>
                            <span className="pie-creditos__textos">
                                {lider && <span className="pie-creditos__lider">Líder del proyecto</span>}
                                <span className="pie-creditos__nombre">{nombre}</span>
                                <span className="pie-creditos__rol">{rol}</span>
                            </span>
                            {linkedin && <span className="pie-creditos__linkedin"><IconoLinkedin /></span>}
                        </>
                    );
                    return (
                        <li key={nombre} className={lider ? "pie-creditos__destacado" : undefined}>
                            {linkedin
                                ? <a className="pie-creditos__persona" href={linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn de ${nombre} (se abre en otra pestaña)`}>{contenido}</a>
                                : <span className="pie-creditos__persona">{contenido}</span>}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export function EncabezadoPortal() {
    return (
        <header className="encabezado-portal">
            <div className="encabezado-portal__logos">
                <img src={logoMexico} alt="Gobierno de México" className="logo-mexico" />
                <span className="encabezado-portal__separador" aria-hidden="true" />
                <img src={logoNayarit} alt="Gobierno de Nayarit" className="logo-nayarit" />
                <span className="encabezado-portal__separador" aria-hidden="true" />
                <Link to="/" className="encabezado-portal__biblioteca" aria-label="Biblioteca Solón Argüello, ir al inicio">
                    <span className="logo-solon logo-solon--blanco" />
                </Link>
            </div>
        </header>
    );
}

const columnas = [
    {
        titulo: "Servicios de la biblioteca",
        enlaces: [
            { texto: "Actividades y eventos", ruta: "/eventos" },
            { texto: "Credencial de la biblioteca", ruta: "/credencial" },
            { texto: "Agenda de espacios", ruta: "/espacios" },
            { texto: "Proponer un evento", ruta: "/eventos" },
            { texto: "Catálogo de la biblioteca", ruta: "/catalogo" },
        ],
    },
    {
        // TODO: enlazar cuando existan las páginas de accesibilidad, términos y alerta
        titulo: "Información",
        enlaces: [
            { texto: "Declaración de accesibilidad" },
            { texto: "Términos y condiciones" },
            { texto: "Alerta" },
        ],
    },
    {
        titulo: "Biblioteca",
        enlaces: [
            { texto: "Biblioteca Pública Central Estatal" },
            { texto: "Solón Argüello" },
            { texto: "Tepic, Nayarit" },
            { texto: "Contacto y ubicación", ruta: "/contacto" },
        ],
    },
];

// Pie: logos apilados a la izquierda y columnas de enlaces a la derecha
export function PiePortal() {
    return (
        <footer className="pie-portal">
            <div className="pie-portal__contenido">
                <div className="pie-portal__logos">
                    <div>
                        <small>FEDERACIÓN</small>
                        <img src={logoMexico} alt="Gobierno de México" className="pie-portal__logo-mexico" />
                    </div>
                    <div>
                        <small>ESTADO</small>
                        <img src={logoNayarit} alt="Gobierno de Nayarit" className="pie-portal__logo-nayarit" />
                    </div>
                    <div>
                        <small>BIBLIOTECA</small>
                        <span className="logo-solon logo-solon--blanco" role="img" aria-label="Biblioteca Solón Argüello" />
                    </div>
                    <div>
                        <small>COLABORADORES</small>
                        <div className="pie-portal__colaboradores"><LogosColaboradores /></div>
                    </div>
                </div>

                <div className="pie-portal__columnas">
                    {columnas.map((columna) => (
                        <nav key={columna.titulo} aria-label={columna.titulo}>
                            <h2>{columna.titulo}</h2>
                            <ul>
                                {columna.enlaces.map((enlace) => (
                                    <li key={enlace.texto}>
                                        {enlace.ruta ? <Link to={enlace.ruta}>{enlace.texto}</Link> : enlace.texto}
                                    </li>
                                ))}
                            </ul>
                        </nav>
                    ))}
                    <div>
                        <h2>Síguenos</h2>
                        <ul className="redes redes--grandes">
                            {redes.map((red) => (
                                <li key={red.nombre} className={`red red--${red.clase}`}>
                                    {red.enlace ? (
                                        <a href={red.enlace} target="_blank" rel="noopener noreferrer" aria-label={`${red.nombre} de la biblioteca (se abre en otra pestaña)`}>
                                            <img src={red.iconoGrande} alt="" />
                                        </a>
                                    ) : <img src={red.iconoGrande} alt={red.nombre} />}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>

            <Creditos />

            <div className="pie-portal__legal">
                <p>Gobierno de México · Gobierno de Nayarit · Biblioteca Solón Argüello</p>
            </div>
        </footer>
    );
}
