// Atención › Avisos por WhatsApp (T-074, datos reales: servicios/avisos.ts).
// 2 dic 2026 (Aldahir: «mejora la parte de los avisos»): rehecho con las piezas del panel y la plantilla «Lista», como
// Contactos y sugerencias. Arriba, las cifras por estado (por enviar, enviados, entregados y fallidos) que filtran: era lo
// que pidió la revisión del Sprint 4 («cuántos se entregaron y cuántos fallaron»). Lista con buscador y «Filtros» | al lado,
// el aviso elegido (mensaje, siguiente paso, enlace de WhatsApp, registrar el resultado e historial), el formulario para
// preparar uno nuevo, o «Cómo funciona». El portal no envía mensajes: la persona del personal los manda desde WhatsApp.
// Desde el Resumen se puede llegar con ?aviso=<id> para abrir uno directamente.
import { useContext, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import PanelLayout from "../PanelLayout";
import { Migas } from "../componentes";
import { Aviso, Buscador, Chip, Cifra, Dato, Datos, Encabezado, FiltrosAvanzados, Icono, LineaHistorial, Nota, Paginas, Plegable, Tarjeta, Vacio, type TonoEstado } from "../piezasPanel";
import { EsqueletoLista } from "../../../components/portal/Esqueleto";
import { ContextoPanel } from "../../../servicios/accesoPanel";
import { buscarDestinatarios, crearAviso, estadosSiguientes, listarTodosLosAvisos, prepararAviso, registrarResultadoAviso, type AvisoManual, type DestinatarioAviso, type EstadoAviso } from "../../../servicios/avisos";
import { mensajeError } from "../../../servicios/api";
import { Paso } from "./comun/Paso";
import { fechaHora } from "./comun/fechas";
import "./AvisosManuales.css";

const ESTADOS: Record<EstadoAviso, { chip: string; cifra: string; tono: TonoEstado; resultado: string }> = {
    pendiente: { chip: "Por enviar", cifra: "por enviar", tono: "dorado", resultado: "Volver a dejarlo por enviar" },
    enviado: { chip: "Enviado", cifra: "enviados", tono: "verde", resultado: "Lo envié por WhatsApp" },
    entregado: { chip: "Entregado", cifra: "entregados", tono: "verde", resultado: "Confirmé que le llegó" },
    fallido: { chip: "No se entregó", cifra: "fallidos", tono: "guinda", resultado: "No se pudo entregar" },
};
const ORDEN: EstadoAviso[] = ["pendiente", "fallido", "enviado", "entregado"];
const MOTIVOS: Record<string, string> = { atencion: "Atención individual", comunidad: "Difusión de comunidad", actividad: "Difusión de actividades" };
const SIGUIENTE: Record<EstadoAviso, string> = {
    pendiente: "Abre el enlace de WhatsApp, envía el mensaje y después registra lo que pasó.",
    enviado: "Si la persona confirmó que le llegó, regístralo como entregado.",
    entregado: "Listo: la entrega quedó registrada en el historial.",
    fallido: "Revisa el teléfono con la persona y vuelve a dejarlo por enviar para reintentar.",
};
const POR_PAGINA = 10;

export default function AvisosManuales() {
    const identidad = useContext(ContextoPanel);
    // Reinicia todo lo de la pantalla cuando cambia la cuenta autorizada
    return <PanelLayout titulo="Atención" tema="contenidos paleta"><Bandeja key={identidad?.acceso.usuarioId ?? "sin-cuenta"} /></PanelLayout>;
}

type Vista = { tipo: "como" } | { tipo: "nuevo" } | { tipo: "aviso"; id: string };

function Bandeja() {
    const id = useId();
    const [parametros, setParametros] = useSearchParams();
    const [recarga, setRecarga] = useState(0);
    const [resultado, setResultado] = useState<{ clave: number; avisos?: AvisoManual[]; total?: number; error?: string }>();
    const [estado, setEstado] = useState<"" | EstadoAviso>("");
    const [motivo, setMotivo] = useState("");
    const [texto, setTexto] = useState("");
    const [pagina, setPagina] = useState(1);
    const [vista, setVista] = useState<Vista>(() => (parametros.get("aviso") ? { tipo: "aviso", id: parametros.get("aviso")! } : { tipo: "como" }));
    const [aviso, setAviso] = useState("");

    useEffect(() => {
        let vigente = true;
        listarTodosLosAvisos().then((r) => { if (vigente) setResultado({ clave: recarga, ...r }); })
            .catch((e) => { if (vigente) setResultado({ clave: recarga, error: mensajeError(e) }); });
        return () => { vigente = false; };
    }, [recarga]);

    const avisos = resultado?.avisos ?? [];
    const cuenta = (e: EstadoAviso) => avisos.filter((a) => a.estadoEnvio === e).length;
    const buscado = texto.trim().toLowerCase();
    const visibles = avisos
        .filter((a) => (!estado || a.estadoEnvio === estado) && (!motivo || a.tipoAviso === motivo)
            && (!buscado || [a.titulo, a.destinatario, a.cuerpoAviso, a.id].some((v) => v.toLowerCase().includes(buscado))))
        .sort((a, b) => ORDEN.indexOf(a.estadoEnvio) - ORDEN.indexOf(b.estadoEnvio) || b.creadoEn.localeCompare(a.creadoEn));
    const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
    const actual = Math.min(pagina, paginas);
    const enPagina = visibles.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA);
    const elegido = vista.tipo === "aviso" ? avisos.find((a) => a.id === vista.id) : undefined;
    const activos = [estado, motivo].filter(Boolean).length;
    const motivos = Object.keys(MOTIVOS).filter((m) => avisos.some((a) => a.tipoAviso === m));

    function filtrarEstado(e: "" | EstadoAviso) { setEstado(estado === e ? "" : e); setPagina(1); }
    function abrir(v: Vista) {
        setVista(v); setAviso("");
        if (parametros.has("aviso")) setParametros((p) => { p.delete("aviso"); return p; }, { replace: true });
    }
    function guardado(mensaje: string, siguiente: Vista) { setAviso(mensaje); setVista(siguiente); setRecarga((x) => x + 1); }

    return <>
        <Migas pasos={[["Avisos"]]} />
        <div className="pz-pagina">
            <Encabezado titulo="Avisos por WhatsApp" texto="Prepara el mensaje, envíalo tú desde WhatsApp y registra si llegó. El portal no manda mensajes por su cuenta.">
                {(["pendiente", "enviado", "entregado", "fallido"] as const).map((e) => (
                    <Cifra key={e} icono={e === "fallido" ? "alerta" : e === "pendiente" ? "reloj" : e === "entregado" ? "check" : "aviso"} tono={e === "fallido" ? "vino" : undefined}
                        valor={resultado?.avisos ? cuenta(e) : resultado?.error ? "—" : "…"} texto={ESTADOS[e].cifra} activa={estado === e} alPresionar={() => filtrarEstado(e)} />
                ))}
            </Encabezado>

            {aviso && <Aviso titulo={aviso} />}

            <div className="pz-columnas">
                <Tarjeta icono="aviso" id={`${id}-lista`} titulo="Seguimiento" texto="Primero lo que falta enviar o reintentar" className="pz-pendientes"
                    accion={<button type="button" className="pz-boton pz-boton--chico" aria-pressed={vista.tipo === "nuevo"} onClick={() => abrir({ tipo: "nuevo" })}>Preparar un aviso</button>}>
                    <Buscador etiqueta="Buscar un aviso" placeholder="Destinatario, título o texto del mensaje" valor={texto} alCambiar={(v) => { setTexto(v); setPagina(1); }}>
                        <FiltrosAvanzados activos={activos} alQuitar={() => { setEstado(""); setMotivo(""); setPagina(1); }} grupos={[
                            { titulo: "Estado", valor: estado, alCambiar: (v) => { setEstado(v as "" | EstadoAviso); setPagina(1); },
                                opciones: [{ valor: "", texto: "Todos", cantidad: avisos.length }, ...ORDEN.map((e) => ({ valor: e, texto: ESTADOS[e].chip, cantidad: cuenta(e) }))] },
                            ...(motivos.length > 1 ? [{ titulo: "Motivo", valor: motivo, alCambiar: (v: string) => { setMotivo(v); setPagina(1); },
                                opciones: [{ valor: "", texto: "Todos" }, ...motivos.map((m) => ({ valor: m, texto: MOTIVOS[m], cantidad: avisos.filter((a) => a.tipoAviso === m).length }))] }] : []),
                        ]} />
                    </Buscador>

                    {!resultado && <EsqueletoLista filas={4} texto="Cargando avisos…" />}
                    {resultado?.error && (
                        <div className="av-centro">
                            <Vacio icono="alerta" titulo="No pudimos cargar los avisos" texto={resultado.error}
                                accion={<button type="button" className="pz-boton pz-boton--chico" onClick={() => setRecarga((x) => x + 1)}>Reintentar</button>} />
                        </div>
                    )}
                    {resultado?.avisos && (enPagina.length === 0 ? (
                        <div className="av-centro">
                            <Vacio icono={avisos.length === 0 ? "aviso" : "buscarCuenta"} titulo={avisos.length === 0 ? "Todavía no hay avisos" : "Sin resultados"}
                                texto={avisos.length === 0 ? "Cuando prepares un aviso, aquí le darás seguimiento." : "No hay avisos con esta búsqueda o estos filtros."}
                                accion={avisos.length === 0
                                    ? <button type="button" className="pz-boton pz-boton--chico" onClick={() => abrir({ tipo: "nuevo" })}>Preparar un aviso</button>
                                    : <button type="button" className="pz-boton pz-boton--contorno pz-boton--chico" onClick={() => { setEstado(""); setMotivo(""); setTexto(""); }}>Quitar filtros</button>} />
                        </div>
                    ) : (
                        <div className="pz-grupos" tabIndex={0} role="region" aria-label="Avisos">
                            <ul className="pz-filas">
                                {enPagina.map((a) => {
                                    const abierto = elegido?.id === a.id;
                                    const atencion = a.estadoEnvio === "pendiente" || a.estadoEnvio === "fallido";
                                    return (
                                        <li key={a.id}>
                                            <article className={`pz-fila${a.estadoEnvio === "fallido" ? " pz-fila--guinda" : a.estadoEnvio === "pendiente" ? " pz-fila--espera" : ""}${abierto ? " pz-fila--elegida" : ""}`}>
                                                <span className="pz-fila__icono" aria-hidden="true"><Icono nombre={a.estadoEnvio === "fallido" ? "alerta" : a.estadoEnvio === "entregado" ? "check" : "aviso"} /></span>
                                                <div className="pz-fila__textos">
                                                    <h4 className="pz-fila__titulo" title={a.titulo}>{a.titulo}</h4>
                                                    <p className="pz-fila__detalle"><span>Para {a.destinatario}</span><span>{MOTIVOS[a.tipoAviso] ?? a.tipoAviso}</span><span>{fechaHora(a.creadoEn)}</span></p>
                                                </div>
                                                <Chip tono={ESTADOS[a.estadoEnvio].tono}>{ESTADOS[a.estadoEnvio].chip}</Chip>
                                                <button type="button" className={`pz-boton pz-boton--chico${abierto || atencion ? "" : " pz-boton--contorno"}`} aria-pressed={abierto}
                                                    onClick={() => abrir(abierto ? { tipo: "como" } : { tipo: "aviso", id: a.id })}>
                                                    {abierto ? "Abierto" : a.estadoEnvio === "pendiente" ? "Enviar" : a.estadoEnvio === "fallido" ? "Reintentar" : "Ver"}<span className="solo-lectores"> el aviso {a.titulo}</span>
                                                </button>
                                            </article>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                    {resultado?.total !== undefined && resultado.total > avisos.length && <p className="pz-acciones__nota">Se muestran los {avisos.length} avisos más recientes de {resultado.total}.</p>}
                    <div className="pz-tarjeta__pie">
                        <p aria-live="polite">{enPagina.length} de {visibles.length} avisos</p>
                        <Paginas pagina={actual} paginas={paginas} bloqueada={!resultado} alCambiar={setPagina} />
                    </div>
                </Tarjeta>

                <aside className="pz-lateral" aria-label={vista.tipo === "nuevo" ? "Preparar un aviso" : elegido ? "Aviso elegido" : "Cómo funciona"}>
                    {vista.tipo === "nuevo" ? (
                        <Preparar alCancelar={() => abrir({ tipo: "como" })}
                            alGuardar={(nuevo) => guardado(`Guardaste el aviso para ${nuevo.destinatario}. Ahora envíalo desde WhatsApp.`, { tipo: "aviso", id: nuevo.id })} />
                    ) : elegido ? (
                        <Detalle key={`${elegido.id}:${elegido.version}`} aviso={elegido} alCerrar={() => abrir({ tipo: "como" })}
                            alGuardar={(a) => guardado(`Registraste el aviso como ${ESTADOS[a.estadoEnvio].chip.toLowerCase()}.`, { tipo: "aviso", id: a.id })} />
                    ) : (
                        <>
                            {vista.tipo === "aviso" && resultado?.avisos && <Aviso tono="error" titulo="Ese aviso ya no está en la lista." texto="Puede ser de los más antiguos; búscalo por su título." />}
                            <Tarjeta icono="info" id={`${id}-como`} titulo="Cómo funciona" texto="Elige un aviso de la lista para darle seguimiento" className="pz-tarjeta--actividades">
                                <ol className="pz-linea">
                                    <Paso tono="dorado" icono="usuario" titulo="Prepara" texto="Busca a la persona y escribe el mensaje. Queda por enviar." />
                                    <Paso tono="verde" icono="aviso" titulo="Envía" texto="Abre el enlace de WhatsApp y manda el mensaje tú mismo." />
                                    <Paso tono="verde" icono="check" titulo="Registra" texto="Anota si se envió, si le llegó o si no se pudo entregar." />
                                </ol>
                                <div className="pz-acciones pz-acciones--pie">
                                    <button type="button" className="pz-boton" onClick={() => abrir({ tipo: "nuevo" })}>Preparar un aviso</button>
                                </div>
                            </Tarjeta>
                            <Plegable titulo="Reglas para los avisos">
                                <ul>
                                    <li>Solo a personas con una cuenta activa y teléfono registrado.</li>
                                    <li>La difusión de comunidad o de actividades solo a quien la aceptó en su perfil y eligió WhatsApp.</li>
                                    <li>Nunca incluyas contraseñas ni datos sensibles en el mensaje.</li>
                                    <li>Abrir el enlace no cuenta como enviado: registra lo que de verdad pasó.</li>
                                </ul>
                            </Plegable>
                        </>
                    )}
                </aside>
            </div>
        </div>
    </>;
}

// ---------- Preparar un aviso ----------
function Preparar({ alGuardar, alCancelar }: { alGuardar: (aviso: AvisoManual) => void; alCancelar: () => void }) {
    const id = useId();
    const [personas, setPersonas] = useState<DestinatarioAviso[]>([]);
    const [persona, setPersona] = useState("");
    const [consulta, setConsulta] = useState("");
    const [buscando, setBuscando] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState("");
    const bloqueo = useRef(false); const vigente = useRef(true); const identificador = useRef(crypto.randomUUID());
    useEffect(() => { vigente.current = true; return () => { vigente.current = false; }; }, []);

    async function buscar(e: FormEvent<HTMLFormElement>) {
        e.preventDefault(); if (bloqueo.current) return;
        const texto = String(new FormData(e.currentTarget).get("buscar") ?? "").trim();
        bloqueo.current = true; setOcupado(true); setBuscando(true); setError(""); setPersona(""); setPersonas([]); setConsulta(texto);
        try {
            const datos = await buscarDestinatarios(texto);
            if (vigente.current) { setPersonas(datos); if (datos.length === 1) setPersona(datos[0].id); }
        } catch (er) { if (vigente.current) setError(mensajeError(er)); }
        finally { bloqueo.current = false; if (vigente.current) { setOcupado(false); setBuscando(false); } }
    }
    async function guardar(e: FormEvent<HTMLFormElement>) {
        e.preventDefault(); if (bloqueo.current) return;
        const datos = new FormData(e.currentTarget);
        bloqueo.current = true; setOcupado(true); setError("");
        try {
            const nuevo = await crearAviso({ id: identificador.current, usuarioId: persona, titulo: String(datos.get("titulo")), cuerpoAviso: String(datos.get("mensaje")), tipoAviso: String(datos.get("tipo")) });
            if (vigente.current) { identificador.current = crypto.randomUUID(); alGuardar(nuevo); }
        } catch (er) { if (vigente.current) setError(mensajeError(er)); }
        finally { bloqueo.current = false; if (vigente.current) setOcupado(false); }
    }

    const elegida = personas.find((p) => p.id === persona);
    const whatsapp = elegida?.canalPreferido === "whatsapp_manual";
    const canales: Record<string, string> = { portal: "Portal", correo: "Correo", telefono: "Teléfono", whatsapp_manual: "WhatsApp" };
    return (
        <Tarjeta icono="usuario" id={`${id}-preparar`} titulo="Preparar un aviso" texto="Busca a la persona por su nombre" className="av-lateral">
            <form onSubmit={buscar} className="av-buscar" role="search">
                <label className="pz-campo pz-campo--lleno">
                    <span>Destinatario</span>
                    <input type="search" name="buscar" minLength={3} maxLength={100} required disabled={ocupado} placeholder="Al menos 3 letras del nombre" />
                </label>
                <button type="submit" className="pz-boton pz-boton--chico" disabled={ocupado}>{buscando ? "Buscando…" : "Buscar"}</button>
            </form>
            <p className="pz-acciones__nota" role="status">
                {buscando ? "Buscando…" : consulta && !error
                    ? personas.length === 0 ? `Sin coincidencias para ${consulta}. Solo aparecen cuentas activas con teléfono.`
                        : personas.length === 1 ? "Una coincidencia: ya quedó elegida." : `${personas.length} coincidencias: elige a la persona.`
                    : null}
            </p>
            {personas.length > 1 && (
                <fieldset className="av-personas" disabled={ocupado}>
                    <legend className="solo-lectores">Resultados de la búsqueda</legend>
                    {personas.map((p) => (
                        <label key={p.id} className={`pz-casilla${persona === p.id ? " pz-casilla--elegida" : ""}`}>
                            <input type="radio" name="destinatario" value={p.id} checked={persona === p.id} onChange={() => { setPersona(p.id); setError(""); }} />
                            <span><strong>{p.nombre}</strong><small>{p.telefono}</small></span>
                        </label>
                    ))}
                </fieldset>
            )}
            {elegida && (
                <form key={persona} onSubmit={guardar} className="av-formulario">
                    <Datos>
                        <Dato icono="usuario" etiqueta="Para" ancho>{elegida.nombre}</Dato>
                        <Dato icono="mensajes" etiqueta="Teléfono" ancho>{elegida.telefono}</Dato>
                    </Datos>
                    <div className="av-preferencias">
                        <Chip tono="gris">Prefiere {canales[elegida.canalPreferido ?? ""] ?? "sin canal"}</Chip>
                        <Chip tono={elegida.recibirAvisosComunidad ? "verde" : "gris"}>{elegida.recibirAvisosComunidad ? "Acepta comunidad" : "Sin comunidad"}</Chip>
                        <Chip tono={elegida.recibirAvisosActividades ? "verde" : "gris"}>{elegida.recibirAvisosActividades ? "Acepta actividades" : "Sin actividades"}</Chip>
                    </div>
                    <fieldset className="av-campos" disabled={ocupado}>
                        <label className="pz-campo pz-campo--lleno">
                            <span>Motivo</span>
                            <select name="tipo" defaultValue="atencion">
                                <option value="atencion">Atención individual</option>
                                <option value="comunidad" disabled={!whatsapp || !elegida.recibirAvisosComunidad}>Difusión de comunidad</option>
                                <option value="actividad" disabled={!whatsapp || !elegida.recibirAvisosActividades}>Difusión de actividades</option>
                            </select>
                        </label>
                        {(!whatsapp || !elegida.recibirAvisosComunidad || !elegida.recibirAvisosActividades) && <p className="pz-acciones__nota">La difusión solo se habilita si la persona eligió WhatsApp y aceptó ese tipo de aviso en su perfil.</p>}
                        <label className="pz-campo pz-campo--lleno"><span>Título</span><input type="text" name="titulo" maxLength={150} required /></label>
                        <label className="pz-campo pz-campo--lleno"><span>Mensaje</span><textarea name="mensaje" rows={4} maxLength={2000} required /></label>
                        <label className="pz-casilla"><input type="checkbox" required /><span>Revisé a quién va y que el mensaje no lleva contraseñas ni datos sensibles.</span></label>
                    </fieldset>
                    {error && <Aviso tono="error" titulo="No se guardó." texto={error} />}
                    <div className="pz-acciones">
                        <button type="submit" className="pz-boton" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar aviso"}</button>
                    </div>
                </form>
            )}
            {!elegida && error && <Aviso tono="error" titulo="No se pudo buscar." texto={error} />}
            <div className="pz-acciones pz-acciones--pie">
                <button type="button" className="pz-boton pz-boton--contorno pz-boton--chico" onClick={alCancelar}>Cancelar</button>
            </div>
        </Tarjeta>
    );
}

// ---------- El aviso elegido ----------
function Detalle({ aviso, alGuardar, alCerrar }: { aviso: AvisoManual; alGuardar: (a: AvisoManual) => void; alCerrar: () => void }) {
    const id = useId();
    const [enlace, setEnlace] = useState("");
    const [registrando, setRegistrando] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState("");
    const bloqueo = useRef(false);
    const opciones = estadosSiguientes(aviso.estadoEnvio);
    const e = ESTADOS[aviso.estadoEnvio];

    async function ejecutar(accion: () => Promise<void>) {
        if (bloqueo.current) return; bloqueo.current = true; setOcupado(true); setError("");
        try { await accion(); } catch (er) { setError(mensajeError(er)); }
        finally { bloqueo.current = false; setOcupado(false); }
    }
    function registrar(ev: FormEvent<HTMLFormElement>) {
        ev.preventDefault(); const datos = new FormData(ev.currentTarget);
        void ejecutar(async () => alGuardar(await registrarResultadoAviso(aviso, String(datos.get("estado")) as EstadoAviso, String(datos.get("nota")))));
    }

    return (
        <Tarjeta icono="aviso" id={`${id}-aviso`} titulo={aviso.titulo} texto={`Para ${aviso.destinatario}`} accion={<Chip tono={e.tono}>{e.chip}</Chip>} className="av-lateral">
            <Datos>
                <Dato icono="lista" etiqueta="Motivo">{MOTIVOS[aviso.tipoAviso] ?? aviso.tipoAviso}</Dato>
                <Dato icono="info" etiqueta="Folio"><span title={aviso.id}>{aviso.id.slice(0, 8).toUpperCase()}</span></Dato>
                <Dato icono="reloj" etiqueta="Preparado" ancho>{fechaHora(aviso.creadoEn)}</Dato>
            </Datos>
            <Nota titulo="Mensaje"><div className="pz-nota__desplazable av-texto">{aviso.cuerpoAviso}</div></Nota>
            <p className="av-siguiente"><Icono nombre="info" />{SIGUIENTE[aviso.estadoEnvio]}</p>

            {aviso.estadoEnvio === "pendiente" && !enlace && (
                <button type="button" className="pz-boton" disabled={ocupado} onClick={() => void ejecutar(async () => setEnlace((await prepararAviso(aviso.id)).enlace))}>
                    {ocupado ? "Preparando…" : "Preparar enlace de WhatsApp"}
                </button>
            )}
            {enlace && (
                <div className="av-enlace">
                    <a href={enlace} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="pz-boton">Abrir WhatsApp</a>
                    <p className="pz-acciones__nota">Se abre en otra pestaña. El aviso sigue por enviar hasta que registres lo que pasó.</p>
                </div>
            )}

            {opciones.length > 0 && (registrando ? (
                <form className="pz-decision" onSubmit={registrar} aria-label="Registrar el resultado">
                    <fieldset className="av-campos" disabled={ocupado}>
                        <label className="pz-campo pz-campo--lleno">
                            <span>¿Qué pasó?</span>
                            <select name="estado" required defaultValue="">
                                <option value="" disabled>Elige el resultado</option>
                                {opciones.map((o) => <option key={o} value={o}>{ESTADOS[o].resultado}</option>)}
                            </select>
                        </label>
                        <label className="pz-campo pz-campo--lleno"><span>Nota</span>
                            <textarea name="nota" rows={3} maxLength={2000} required placeholder="Por ejemplo: lo envié a las 10:20 y respondió que lo recibió" /></label>
                        <label className="pz-casilla"><input type="checkbox" required /><span>Confirmo lo que pasó en WhatsApp; abrir el enlace no cuenta como enviado.</span></label>
                    </fieldset>
                    <div className="pz-acciones">
                        <button type="submit" className="pz-boton" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar resultado"}</button>
                        <button type="button" className="pz-boton pz-boton--contorno" disabled={ocupado} onClick={() => setRegistrando(false)}>Cancelar</button>
                    </div>
                </form>
            ) : (
                <button type="button" className={`pz-boton${aviso.estadoEnvio === "pendiente" ? " pz-boton--contorno" : ""}`} onClick={() => setRegistrando(true)}>Registrar lo que pasó</button>
            ))}

            {error && <Aviso tono="error" titulo="No se guardó." texto={error} />}

            <div className="av-historial">
                <p className="av-historial__titulo">Historial ({aviso.historial.length})</p>
                <LineaHistorial etiqueta="Historial del aviso" movimientos={[...aviso.historial].reverse().map((h) => ({
                    titulo: h.estado === "pendiente" ? "Quedó por enviar" : ESTADOS[h.estado]?.chip ?? h.estado,
                    detalle: `${fechaHora(h.fecha)}, ${h.actor}`, nota: h.nota || undefined,
                    tono: h.estado === "fallido" ? "guinda" as const : h.estado === "pendiente" ? "dorado" as const : "verde" as const,
                }))} />
            </div>
            <div className="pz-acciones pz-acciones--pie">
                <button type="button" className="pz-boton pz-boton--contorno pz-boton--chico" onClick={alCerrar}>Cerrar</button>
            </div>
        </Tarjeta>
    );
}
