import { useEffect, useState } from "react";
import { Link } from "react-router";
import { consultarAgenda } from "../../../servicios/actividades";
import { INTERVALO_PORTADA, eventosPortada, type EventoPortada } from "./eventosPortada";
import type { TipoActividad } from "./datos";
import { fechaCaja } from "../eventos/datosAgenda";
import { useTramite } from "../credencial/datos";
import { useEstadoBiblioteca } from "./horarioBiblioteca";
import "./Portada.css";
import foto from "../../../assets/inicio/portada-foto.webp";
import circulo1 from "../../../assets/comun/iconos/encabezado-circulo-1.svg";
import circulo2 from "../../../assets/comun/iconos/encabezado-circulo-2.svg";
import rama from "../../../assets/inicio/portada-rama.svg";
import iconoUsuarios from "../../../assets/inicio/somos-usuarios.svg";
import iconoAcervo from "../../../assets/inicio/somos-libro.svg";
import iconoAgenda from "../../../assets/inicio/somos-calendario.svg";
import brillo from "../../../assets/inicio/portada-brillo.svg";
import iconoLibro from "../../../assets/inicio/portada-libro.svg";
import iconoUsuariosEtiqueta from "../../../assets/inicio/etiqueta-usuarios.svg";
import iconoPeriodico from "../../../assets/inicio/etiqueta-periodico.svg";
import iconoCalendario from "../../../assets/inicio/dato-calendario.svg";
import iconoCredencial from "../../../assets/inicio/portada-credencial.svg";

// Qué tipo de biblioteca somos
const perfiles = [
    { titulo: "Comunitaria", texto: "Abierta a todas las personas de Tepic y su región.", icono: iconoUsuarios },
    { titulo: "Académica", texto: "Acervo y consulta para estudiar e investigar.", icono: iconoAcervo },
    { titulo: "Cultural", texto: "Talleres, lecturas y actividades para todas las edades.", icono: iconoAgenda },
];

const iconosTipo: Record<TipoActividad, string> = {
    Taller: iconoLibro,
    Actividad: iconoUsuariosEtiqueta,
    "Agenda cultural": iconoPeriodico,
};

// Próximas actividades publicadas para la portada (undefined = cargando)
function useEventosPortada() {
    const [eventos, setEventos] = useState<EventoPortada[]>();
    useEffect(() => {
        let vigente = true;
        const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mazatlan" });
        // Mismos filtros que la sección «Actividades»: la consulta se reutiliza
        consultarAgenda({ desde: hoy, limite: 6 })
            .then((lista) => { if (vigente) setEventos(eventosPortada(lista.actividades, hoy)); })
            .catch(() => { if (vigente) setEventos([]); });
        return () => { vigente = false; };
    }, []);
    return eventos;
}

// Pasa sola de una actividad a otra. Se detiene con el mouse encima o con el foco, y no avanza si la persona pidió
// reducir animaciones. `vuelta` cambia con cada espera nueva: reinicia la barra de avance junto con el reloj.
function useRotacion(total: number) {
    const [indice, setIndice] = useState(0);
    const [pausa, setPausa] = useState(false);
    const [vuelta, setVuelta] = useState(0);
    useEffect(() => {
        const reducir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (total < 2 || pausa || reducir) return;
        const reloj = window.setTimeout(() => { setIndice((i) => (i + 1) % total); setVuelta((v) => v + 1); }, INTERVALO_PORTADA);
        return () => window.clearTimeout(reloj);
    }, [total, pausa, vuelta]);
    const seguir = () => { setPausa(false); setVuelta((v) => v + 1); };
    const pausar = { onMouseEnter: () => setPausa(true), onMouseLeave: seguir, onFocus: () => setPausa(true), onBlur: seguir };
    const ir = (i: number) => { setIndice(i); setVuelta((v) => v + 1); };
    return { indice: total ? indice % total : 0, pausa, vuelta, pausar, ir };
}

// Tarjeta sobre la foto: lleva al detalle de la actividad que se está mostrando
function TarjetaEvento({ evento, posicion, total, pausa, vuelta }: { evento?: EventoPortada; posicion: number; total: number; pausa: boolean; vuelta: number }) {
    if (!evento) {
        return (
            <Link to="/eventos" className="portada__tarjeta">
                <span className="chip-dorado"><img src={iconoCalendario} alt="" />Agenda</span>
                <span className="portada__tarjeta-titulo">Pronto publicaremos nuevas actividades</span>
                <span className="portada__tarjeta-dato">Consulta la agenda de la biblioteca</span>
            </Link>
        );
    }
    const caja = fechaCaja(evento.fecha);
    return (
        <Link key={evento.id} to={`/eventos/${evento.id}`} className="portada__tarjeta portada__tarjeta--evento" title={evento.titulo}>
            <span className="portada__fecha" aria-hidden="true"><strong>{caja.dia}</strong>{caja.mes}</span>
            <span className="portada__tarjeta-textos">
                <span className="chip-dorado"><img src={iconosTipo[evento.tipo]} alt="" />{evento.tipo}</span>
                <span className="portada__tarjeta-titulo">{evento.titulo}</span>
                <span className="portada__tarjeta-dato">{evento.hora ? `${evento.hora} h` : "Consulta el horario"}<b>Ver actividad</b></span>
                <span className="solo-lectores"> {evento.cuando}{total > 1 ? `, actividad ${posicion + 1} de ${total}` : ""}</span>
            </span>
            {total > 1 && <span className={`portada__avance${pausa ? " portada__avance--pausa" : ""}`} key={vuelta} aria-hidden="true" style={{ animationDuration: `${INTERVALO_PORTADA}ms` }} />}
        </Link>
    );
}

// Miniaturas a la derecha del arco: las próximas actividades; al tocar una, se muestra
const MAXIMO_MINIATURAS = 5;
function Miniaturas({ eventos, indice, ir }: { eventos: EventoPortada[]; indice: number; ir: (i: number) => void }) {
    if (eventos.length < 2) return null;
    return (
        <div className="portada__miniaturas" role="group" aria-label="Próximas actividades">
            {eventos.slice(0, MAXIMO_MINIATURAS).map((e, i) => (
                <button key={e.id} type="button" className={`portada__miniatura${i === indice ? " portada__miniatura--activa" : ""}`} aria-pressed={i === indice}
                    aria-label={`Mostrar ${e.titulo}`} title={e.titulo} onClick={() => ir(i)}>
                    <img src={e.imagen} alt="" loading="lazy" decoding="async" />
                    <span aria-hidden="true">{fechaCaja(e.fecha).dia}</span>
                </button>
            ))}
        </div>
    );
}

// «Tramita tu credencial» lleva a /credencial y no aparece si la cuenta ya tiene una credencial vigente
function ChipCredencial({ sesion }: { sesion: boolean }) {
    return sesion ? <ChipCredencialConSesion /> : <EnlaceCredencial />;
}

function ChipCredencialConSesion() {
    const { estado } = useTramite();
    return estado === "vigente" ? null : <EnlaceCredencial />;
}

function EnlaceCredencial() {
    return (
        <Link to="/credencial" className="portada__chip portada__chip--credencial">
            <img src={iconoCredencial} alt="" />
            Tramita tu credencial
        </Link>
    );
}

// Primera sección verde: quiénes somos y la foto en forma de arco con la actividad que se está mostrando
function Portada({ sesion = false }: { sesion?: boolean }) {
    const eventos = useEventosPortada()?.slice(0, MAXIMO_MINIATURAS);
    const total = eventos?.length ?? 0;
    const { indice, pausa, vuelta, pausar, ir } = useRotacion(total);
    const evento = eventos?.[indice];
    // Sin actividades se queda la foto de la biblioteca
    const imagen = evento?.imagen ?? foto;
    const fotos = [...new Set([foto, ...(eventos ?? []).map((e) => e.imagen)])];

    const estadoAcervo = useEstadoBiblioteca();
    return (
        <section className="portada">
            <img className="portada__circulo portada__circulo--1" src={circulo1} alt="" />
            <img className="portada__circulo portada__circulo--2" src={circulo2} alt="" />
            <img className="portada__rama" src={rama} alt="" />

            <div className="portada__texto">
                {/* Abierto o cerrado según el horario y la hora de Tepic; se actualiza cada minuto */}
                <span key={estadoAcervo.texto} className={`portada__etiqueta portada__etiqueta--${estadoAcervo.abierta ? "abierta" : "cerrada"}`} role="status">
                    <span className="portada__estado-punto" aria-hidden="true" />
                    {estadoAcervo.texto}
                </span>
                <h1 className="portada__titulo">
                    Biblioteca <span>Solón Argüello</span>
                </h1>
                <p className="portada__descripcion">
                    Somos la Biblioteca Pública Central Estatal de Nayarit: un espacio abierto para leer, aprender y
                    encontrarnos.
                </p>
                <ul className="portada__perfiles">
                    {perfiles.map((perfil) => (
                        <li key={perfil.titulo}>
                            <span className="portada__perfil-icono">
                                <img src={perfil.icono} alt="" />
                            </span>
                            <strong>{perfil.titulo}</strong>
                            <p>{perfil.texto}</p>
                        </li>
                    ))}
                </ul>
                <div className="portada__acciones">
                    {/* HU-04: inicio → /catalogo → Koha (2 clics) */}
                    <Link to="/catalogo" className="boton-blanco">
                        Explora el catálogo Koha
                    </Link>
                    <Link to="/acerca" className="boton-contorno boton-contorno--alto">
                        Acerca de la biblioteca
                    </Link>
                </div>
            </div>

            <div className="portada__composicion portada__composicion--viva" {...pausar}>
                <span className="portada__orbita" aria-hidden="true" />
                <img className="portada__brillo" src={brillo} alt="" />
                <div className="portada__marco" />
                {/* Todas las fotos se cargan una vez y quedan apiladas; al cambiar de actividad solo cambia
                    cuál se ve (opacity). Así no se vuelve a montar ni a decodificar una imagen en cada cambio. */}
                <div className="portada__fotos">
                    {fotos.map((src) => (
                        <img key={src} className={`portada__foto${src === imagen ? " portada__foto--activa" : ""}`}
                            src={src} alt="" decoding="async" />
                    ))}
                </div>

                <span className="portada__destello portada__destello--1" aria-hidden="true" />
                <span className="portada__destello portada__destello--2" aria-hidden="true" />
                <span className="portada__destello portada__destello--3" aria-hidden="true" />
                {eventos !== undefined && <TarjetaEvento evento={evento} posicion={indice} total={total} pausa={pausa} vuelta={vuelta} />}
                {eventos && <Miniaturas eventos={eventos} indice={indice} ir={ir} />}

                <ChipCredencial sesion={sesion} />
                <span className="portada__insignia">
                    <strong>+2 mil</strong>
                    volúmenes
                </span>
            </div>
        </section>
    );
}

export default Portada;
