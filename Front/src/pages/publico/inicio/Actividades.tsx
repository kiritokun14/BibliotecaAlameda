import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Bloque, EncabezadoSeccion, Etiqueta } from "./Bloque";
import { Flecha, Puntos } from "./ControlesCarrusel";
import { useCarrusel } from "./useCarrusel";
import { ChipsFiltro } from "../../../components/portal/BarraFiltros";
import { type Actividad, type TipoActividad } from "./datos";
import { consultarAgenda, type ActividadPublica } from "../../../servicios/actividades";
import { Bloque as BloqueEsqueleto } from "../../../components/portal/Esqueleto";
import { mensajeError } from "../../../servicios/api";
import { IMAGEN_TIPO } from "./eventosPortada";
import { fotoDeActividad } from "../../../servicios/imagenesActividad";
import { sesionVigente } from "../../../servicios/vigenciaActividades";
import circulo1 from "../../../assets/comun/iconos/bloque-circulo-1.svg";
import circulo2 from "../../../assets/comun/iconos/bloque-circulo-2.svg";
import textura from "../../../assets/inicio/actividades-textura.svg";
import iconoCalendarioEtiqueta from "../../../assets/inicio/noticia-calendario.svg";
import iconoLibro from "../../../assets/inicio/portada-libro.svg";
import iconoUsuariosEtiqueta from "../../../assets/inicio/etiqueta-usuarios.svg";
import iconoPeriodico from "../../../assets/inicio/etiqueta-periodico.svg";
import iconoCalendario from "../../../assets/inicio/dato-calendario.svg";
import iconoReloj from "../../../assets/comun/iconos/dato-reloj.svg";
import iconoUsuarios from "../../../assets/comun/iconos/dato-usuarios.svg";
import anterior from "../../../assets/inicio/carrusel-anterior.svg";
import siguiente from "../../../assets/inicio/carrusel-siguiente.svg";
import filtroTodas from "../../../assets/comun/iconos/filtro-todas.svg";
import filtroTalleres from "../../../assets/inicio/filtro-talleres.svg";
import filtroActividades from "../../../assets/inicio/filtro-actividades.svg";
import filtroAgenda from "../../../assets/inicio/filtro-agenda.svg";

const iconosTipo: Record<TipoActividad, string> = {
    Taller: iconoLibro,
    Actividad: iconoUsuariosEtiqueta,
    "Agenda cultural": iconoPeriodico,
};

// null = "Todas"
const filtros: { texto: string; tipo: TipoActividad | null; icono: string }[] = [
    { texto: "Todas", tipo: null, icono: filtroTodas },
    { texto: "Talleres", tipo: "Taller", icono: filtroTalleres },
    { texto: "Actividades", tipo: "Actividad", icono: filtroActividades },
    { texto: "Agenda cultural", tipo: "Agenda cultural", icono: filtroAgenda },
];

// Filtro sin actividades (o agenda vacía): ocupa el mismo alto que las tarjetas, para que el bloque no se encoja,
// y propone las categorías que sí tienen
const NOMBRES: Record<TipoActividad, string> = { Taller: "talleres", Actividad: "actividades", "Agenda cultural": "eventos de la agenda cultural" };
function SinActividades({ tipo, error, actividades, alElegir }: { tipo: TipoActividad | null; error?: string; actividades: Actividad[]; alElegir: (tipo: TipoActividad | null) => void }) {
    const otras = filtros.filter((f) => f.tipo && f.tipo !== tipo && actividades.some((a) => a.tipo === f.tipo));
    return (
        <div className="actividades-vacio" key={tipo ?? "todas"} role="status">
            {/* Detalles.css da escala y alto al bloque con :has(.tarjeta-actividad); sin tarjetas el bloque cambiaba de tamaño */}
            <span className="tarjeta-actividad actividades-vacio__marca" aria-hidden="true" />
            <span className="actividades-vacio__icono" aria-hidden="true"><img src={tipo ? iconosTipo[tipo] : iconoCalendarioEtiqueta} alt="" /></span>
            <h3>{error ? "No pudimos cargar las actividades" : tipo ? `Por ahora no hay ${NOMBRES[tipo]}` : "Pronto habrá nuevas actividades"}</h3>
            <p>{error ?? (tipo ? "Estamos preparando las próximas. Mientras, mira lo que sí puedes disfrutar:" : "Consulta el calendario o vuelve en unos días.")}</p>
            <div className="actividades-vacio__opciones">
                {otras.map((f) => (
                    <button key={f.texto} type="button" onClick={() => alElegir(f.tipo)}>{f.texto}<span>{actividades.filter((a) => a.tipo === f.tipo).length}</span></button>
                ))}
                {tipo && actividades.length > 0 ? <button type="button" className="actividades-vacio__todas" onClick={() => alElegir(null)}>Ver todas</button>
                    : <Link to="/eventos/calendario" className="actividades-vacio__todas">Ver el calendario</Link>}
            </div>
        </div>
    );
}

const hoyTepic = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mazatlan' });

// Solo lo que todavía no termina: cada actividad con su próxima sesión vigente (las terminadas no se muestran)
function aActividades(lista: ActividadPublica[]): Actividad[] {
    return lista.flatMap(a => {
        const sesion = sesionVigente(a);
        if (!sesion) return [];
        const tipo: TipoActividad = a.tipo === 'Taller' ? 'Taller' : ['Presentación', 'Exposición'].includes(a.tipo) ? 'Agenda cultural' : 'Actividad';
        return [{ id: a.folio, titulo: a.nombre, tipo, fecha: sesion.fecha, origen: a.origen,
            horario: `${sesion.inicio} a ${sesion.fin} h`, publico: a.publico, imagen: fotoDeActividad(a.imagen, IMAGEN_TIPO[tipo]) }];
    });
}

// Lo último que se mostró en esta pestaña: al volver a Inicio las actividades aparecen al instante
let ultimas: Actividad[] | undefined;

function Actividades() {
    const [resultado, setResultado] = useState<{ actividades: Actividad[]; error?: string } | undefined>(
        () => (ultimas ? { actividades: ultimas } : undefined));
    useEffect(() => {
        let vigente = true;
        const cargar = () => {
            const desde = hoyTepic();
            consultarAgenda({ desde, limite: 6 }).then(lista => {
                if (!vigente) return;
                ultimas = aActividades(lista.actividades);
                setResultado({ actividades: ultimas });
            }).catch(error => { if (vigente) setResultado(previo => previo && !previo.error ? previo : { actividades: [], error: mensajeError(error) }); });
        };
        cargar(); window.addEventListener('focus', cargar);
        return () => { vigente = false; window.removeEventListener('focus', cargar); };
    }, []);
    const actividades = resultado?.actividades ?? [];
    const [tipoElegido, setTipoElegido] = useState<TipoActividad | null>(null);
    const visibles = tipoElegido ? actividades.filter((actividad) => actividad.tipo === tipoElegido) : actividades;
    const { refPista, pagina, totalPaginas, alDesplazar, irAnterior, irSiguiente, irAPagina } = useCarrusel(`${tipoElegido}:${actividades.map(a => a.id).join()}`);

    return (
        <section className="seccion-inicio seccion-inicio--crema">
            <Bloque tema="guinda" circulos={[circulo1, circulo2]} textura={{ src: textura, ancho: 420, alto: 300 }}>
                <EncabezadoSeccion
                    etiqueta="Eventos y actividades"
                    iconoEtiqueta={iconoCalendarioEtiqueta}
                    titulo={<>Actividades <span>bibliotecarias</span></>}
                />

                {/* Mismas pastillas que los demás filtros del portal, en su versión para fondo oscuro */}
                <div className="filtros-actividad">
                    <ChipsFiltro
                        oscuro
                        etiqueta="Filtrar actividades por categoría"
                        opciones={filtros.map((f) => ({ valor: f.tipo ?? "", texto: f.texto, icono: f.icono }))}
                        activa={tipoElegido ?? ""}
                        alElegir={(valor) => setTipoElegido((valor || null) as TipoActividad | null)}
                    />
                </div>

                <div className={`carrusel${totalPaginas > 1 && visibles.length ? "" : " carrusel--sin-flechas"}`}>
                    <Flecha lado="anterior" icono={anterior} alPresionar={irAnterior} />
                    <div className="carrusel__pista carrusel__pista--tarjetas" ref={refPista} onScroll={alDesplazar}>
                        {/* Mientras llegan: tarjetas-esqueleto del mismo tamaño, para que la sección no salte */}
                        {!resultado && [0, 1, 2].map((i) => (
                            <article key={`esqueleto-${i}`} className="tarjeta-actividad tarjeta-actividad--esqueleto" aria-hidden="true">
                                <BloqueEsqueleto clase="tarjeta-actividad__esqueleto-imagen" />
                                <div className="tarjeta-actividad__contenido">
                                    <BloqueEsqueleto clase="esqueleto__chip" />
                                    <BloqueEsqueleto clase="esqueleto__titulo" ancho="85%" />
                                    <BloqueEsqueleto clase="esqueleto__titulo" ancho="55%" />
                                    <BloqueEsqueleto clase="esqueleto__linea" ancho="60%" />
                                    <BloqueEsqueleto clase="esqueleto__linea" ancho="45%" />
                                </div>
                            </article>
                        ))}
                        {resultado && !visibles.length && <SinActividades tipo={tipoElegido} error={resultado.error} actividades={actividades} alElegir={setTipoElegido} />}
                        {visibles.map((actividad) => (
                            <article key={actividad.id} className="tarjeta-actividad">
                                <div className="tarjeta-actividad__imagen">
                                    <img loading="lazy" decoding="async" src={actividad.imagen} alt="" />
                                </div>
                                <div className="tarjeta-actividad__contenido">
                                    <Etiqueta icono={iconosTipo[actividad.tipo]} className="etiqueta-inicio--dorada">
                                        {actividad.tipo}
                                    </Etiqueta>
                                    {actividad.origen && <Etiqueta icono={iconoUsuariosEtiqueta} className="etiqueta-inicio--dorada">{actividad.origen === 'interna' ? 'Interna' : 'Externa'}</Etiqueta>}
                                    <h3>
                                        {/* El enlace cubre toda la tarjeta (ver .tarjeta-actividad__enlace::after).
                                            TODO T-052: crear la página /eventos/:id con el detalle */}
                                        <Link to={`/eventos/${actividad.id}`} className="tarjeta-actividad__enlace">
                                            {actividad.titulo}
                                        </Link>
                                    </h3>
                                    <ul className="datos-actividad">
                                        <li><img src={iconoCalendario} alt="" />{actividad.fecha}</li>
                                        <li><img src={iconoReloj} alt="" />{actividad.horario}</li>
                                        <li><img src={iconoUsuarios} alt="" />{actividad.publico}</li>
                                    </ul>
                                    <span className="enlace-flecha" aria-hidden="true">
                                        Ver detalle
                                    </span>
                                </div>
                            </article>
                        ))}
                    </div>
                    <Flecha lado="siguiente" icono={siguiente} alPresionar={irSiguiente} />
                </div>

                <Puntos total={totalPaginas} activo={pagina} alElegir={irAPagina} />
                {/* Pie del bloque: la nota a la izquierda y «Ver todas las actividades» a la derecha */}
                <div className="actividades-pie">
                    <p className="nota-ejemplo">
                        {!resultado ? <span role="status">Cargando próximas actividades…</span> : resultado.error ? resultado.error : actividades.length === 0 ? 'No hay próximas actividades publicadas.' : 'Programación publicada por la biblioteca. Consulta los avisos en cada actividad.'}
                    </p>
                    <Link to="/eventos" className="boton-dorado boton-dorado--chico">Ver todas las actividades</Link>
                </div>
            </Bloque>
        </section>
    );
}

export default Actividades;
