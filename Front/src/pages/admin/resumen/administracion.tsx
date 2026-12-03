// Resumen de Administración (2 dic 2026): lista real de lo que espera en cada área y, al lado, el portal en cifras.
// Datos y reglas en datosAdministracion.ts. Mismo diseño que los Resúmenes de Servicios Digitales y de Préstamos.
import { useId, useState } from "react";
import { Cabecera, Chip, Enlace, Icono, Segmentado } from "../piezasPanel";
import "./Servicios.css";
import {
    CUENTAS_REVISADAS, NOMBRE_AREA_ADMIN, RUTAS_ADMIN, cargandoAdministracion, cifrasAvisos, cifrasCuentas, filasAdministracion, sinDatosAdministracion,
    type AreaAdmin, type DatosAdministracion, type EstadoFuente,
} from "./datosAdministracion";

function antiguedad(iso: string, hoy = new Date()) {
    const dia = (f: Date) => new Date(f.getFullYear(), f.getMonth(), f.getDate()).getTime();
    const dias = Math.round((dia(hoy) - dia(new Date(iso))) / 86400000);
    return dias <= 0 ? "Hoy" : dias === 1 ? "Ayer" : `Hace ${dias} días`;
}

export function ListaAdministracion({ datos }: { datos: DatosAdministracion }) {
    const id = useId();
    const [area, setArea] = useState<"todo" | AreaAdmin>("todo");
    const filas = filasAdministracion(datos);
    const areas = (Object.keys(NOMBRE_AREA_ADMIN) as AreaAdmin[]).filter((a) => filas.some((f) => f.area === a));
    const elegida = area !== "todo" && !areas.includes(area) ? "todo" : area;
    const visibles = filas.filter((f) => elegida === "todo" || f.area === elegida);
    const cargando = cargandoAdministracion(datos);
    const sinDatos = !cargando && filas.length === 0 && sinDatosAdministracion(datos);
    const problemas = (["contenidos", "avisos", "contactos", "credenciales"] as const)
        .filter((k) => datos[k].estado === "error").map((k) => `${NOMBRE_AREA_ADMIN[k]}: ${datos[k].error}`);
    const recortadas = (["contenidos", "contactos", "credenciales"] as const).filter((k) => datos[k].estado === "listo" && datos[k].total > datos[k].items.length);

    return (
        <section className="pz-tarjeta pz-pendientes" id="pendientes" aria-labelledby={`${id}-titulo`}>
            <Cabecera icono="lista" id={`${id}-titulo`} titulo="Por atender" texto="Primero lo que requiere acción; después lo que lleva más tiempo esperando" />
            {areas.length > 1 && (
                <div className="pz-herramientas">
                    <Segmentado<"todo" | AreaAdmin> etiqueta="Filtrar por área" valor={elegida} alCambiar={setArea}
                        opciones={[{ valor: "todo", texto: "Todo", cantidad: filas.length },
                            ...areas.map((a) => ({ valor: a, texto: NOMBRE_AREA_ADMIN[a], cantidad: filas.filter((f) => f.area === a).length, urgente: filas.some((f) => f.area === a && f.urgente) }))]} />
                </div>
            )}
            {!sinDatos && problemas.map((p) => <p key={p} className="pz-acciones__nota" role="alert">No se pudo cargar. {p}</p>)}

            {cargando && filas.length === 0 ? <p className="pz-acciones__nota rs-vacio-centro" role="status">Revisando cada área…</p>
                : sinDatos ? (
                    <div className="pz-vacio rs-vacio-centro" role="alert">
                        <span className="pz-vacio__insignia" aria-hidden="true"><Icono nombre="alerta" /></span>
                        <p className="pz-vacio__titulo">No pudimos revisar tus pendientes</p>
                        <p>Los servicios no respondieron. Inténtalo de nuevo en unos minutos.</p>
                    </div>
                ) : visibles.length === 0 ? (
                    <div className="pz-vacio rs-vacio-centro">
                        <span className="pz-vacio__insignia" aria-hidden="true"><Icono nombre="check" /></span>
                        <p className="pz-vacio__titulo">Estás al día</p>
                        <p>Cuando llegue un contenido, un mensaje o una solicitud, aparecerá aquí.</p>
                    </div>
                ) : (
                    <div className="pz-grupos" tabIndex={0} role="region" aria-label="Lo que tienes por atender">
                        <ul className="pz-filas">
                            {visibles.map((f) => (
                                <li key={f.id}>
                                    <article className={`pz-fila${f.urgente ? " pz-fila--guinda" : ""}`}>
                                        <span className="pz-fila__icono" aria-hidden="true"><Icono nombre={f.icono} /></span>
                                        <div className="pz-fila__textos">
                                            <h4 className="pz-fila__titulo" title={f.titulo}>{f.titulo}</h4>
                                            <p className="pz-fila__detalle"><span>{f.detalle}</span><span>{antiguedad(f.desde)}</span></p>
                                        </div>
                                        <Chip tono={f.chip.tono}>{f.chip.texto}</Chip>
                                        <Enlace ruta={f.ruta} className={`pz-boton pz-boton--chico${f.urgente ? "" : " pz-boton--contorno"}`}>
                                            {f.accion}<span className="solo-lectores"> {f.titulo}</span>
                                        </Enlace>
                                    </article>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            {recortadas.length > 0 && <p className="pz-acciones__nota">Se muestran los más recientes de {recortadas.map((k) => NOMBRE_AREA_ADMIN[k].toLowerCase()).join(" y ")}; el resto está en su sección.</p>}
        </section>
    );
}

// ---------- Lateral: el portal en cifras ----------
const valor = (estado: EstadoFuente, n: number) => (estado === "listo" ? n : estado === "cargando" ? "…" : "—");

export function TarjetaAdministracion({ datos }: { datos: DatosAdministracion }) {
    const avisos = cifrasAvisos(datos.avisos.items);
    const cuentas = cifrasCuentas(datos.cuentas.items);
    const enviados = avisos.enviados + avisos.entregados;
    const cifras = [
        datos.cuentas.estado !== "sin-permiso" && { texto: "Cuentas", valor: valor(datos.cuentas.estado, datos.cuentas.total), tono: "" },
        datos.cuentas.estado !== "sin-permiso" && { texto: "Del personal", valor: valor(datos.cuentas.estado, cuentas.personal), tono: "" },
        datos.cuentas.estado !== "sin-permiso" && { texto: "Por activar", valor: valor(datos.cuentas.estado, cuentas.porActivar), tono: "dorado" },
        datos.cuentas.estado !== "sin-permiso" && { texto: "Suspendidas", valor: valor(datos.cuentas.estado, cuentas.suspendidas), tono: "gris" },
    ].filter(Boolean) as { texto: string; valor: number | string; tono: string }[];
    const verAvisos = datos.avisos.estado !== "sin-permiso";

    return (
        <section className="pz-tarjeta pz-tarjeta--actividades" aria-labelledby="rs-administracion">
            <Cabecera icono="cuentas" id="rs-administracion" titulo="El portal hoy" texto="Cuentas y avisos por WhatsApp" />
            {cifras.length > 0 && <dl className="pz-mini-cifras">
                {cifras.map((x) => (
                    <div key={x.texto} className={`pz-mini-cifra${x.tono ? ` pz-mini-cifra--${x.tono}` : ""}`}>
                        <dt>{x.texto}</dt>
                        <dd>{x.valor}</dd>
                    </div>
                ))}
            </dl>}
            {datos.cuentas.estado === "listo" && datos.cuentas.total > CUENTAS_REVISADAS && <p className="pz-acciones__nota">Por activar y suspendidas: de las {CUENTAS_REVISADAS} más recientes.</p>}
            {verAvisos && (
                <div className="rs-avisos" aria-label="Avisos por WhatsApp">
                    <p className="rs-avisos__titulo">Avisos por WhatsApp</p>
                    {datos.avisos.estado !== "listo" ? <p className="pz-acciones__nota">{datos.avisos.estado === "cargando" ? "Revisando…" : "No se pudieron cargar."}</p> : datos.avisos.total === 0
                        ? <p className="pz-acciones__nota">Todavía no se ha preparado ningún aviso.</p> : <>
                            <div className="rs-avisos__barra" role="img" aria-label={`${avisos.entregados} entregados, ${avisos.enviados} enviados, ${avisos.pendientes} por enviar y ${avisos.fallidos} fallidos`}>
                                {(["entregados", "enviados", "pendientes", "fallidos"] as const).map((k) => avisos[k] > 0 && <span key={k} className={`rs-avisos__parte rs-avisos__parte--${k}`} style={{ flexGrow: avisos[k] }} />)}
                            </div>
                            <ul className="rs-avisos__leyenda">
                                <li className="rs-avisos__dato--entregados">{avisos.entregados} entregados</li>
                                <li className="rs-avisos__dato--enviados">{avisos.enviados} enviados</li>
                                <li className="rs-avisos__dato--pendientes">{avisos.pendientes} por enviar</li>
                                <li className="rs-avisos__dato--fallidos">{avisos.fallidos} fallidos</li>
                            </ul>
                            {enviados > 0 && <p className="pz-acciones__nota">{Math.round((avisos.entregados / enviados) * 100)} % de los avisos enviados se confirmó como entregado.</p>}
                        </>}
                </div>
            )}
            <div className="pz-acciones pz-acciones--pie">
                {datos.cuentas.estado !== "sin-permiso" && <Enlace ruta={RUTAS_ADMIN.cuentas} className="pz-boton">Cuentas y permisos</Enlace>}
                {verAvisos && <Enlace ruta={RUTAS_ADMIN.avisos} className="pz-boton pz-boton--contorno">Preparar un aviso</Enlace>}
            </div>
        </section>
    );
}
