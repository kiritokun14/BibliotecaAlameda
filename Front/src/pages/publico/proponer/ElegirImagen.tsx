import { useRef } from "react";
import { imagenesActividad, imagenPorClave } from "../../../servicios/imagenesActividad";
import { leerDescripcionPropuesta } from "../../../servicios/propuestasUsuario";

// Carrusel para elegir la foto con la que se verá la actividad en Eventos y en el inicio (Valeria, 1 dic 2026).
// Es opcional: sin elegir, la actividad usa la foto de su tipo, como hasta ahora. Las fotos son reales de la biblioteca.
// Se elige como un grupo de radios (Tab llega al grupo y las flechas cambian de foto); «Anterior» y «Siguiente» recorren la pista.
export default function ElegirImagen({ valor, alCambiar, deshabilitado }: { valor: string; alCambiar: (clave: string) => void; deshabilitado?: boolean }) {
    const pista = useRef<HTMLDivElement>(null);
    const elegida = imagenPorClave(valor);
    const mover = (direccion: 1 | -1) => {
        const p = pista.current;
        if (!p) return;
        const maximo = p.scrollWidth - p.clientWidth;
        if (direccion === 1 && p.scrollLeft >= maximo - 4) p.scrollTo({ left: 0, behavior: "smooth" });
        else if (direccion === -1 && p.scrollLeft <= 4) p.scrollTo({ left: maximo, behavior: "smooth" });
        else p.scrollBy({ left: direccion * p.clientWidth * 0.8, behavior: "smooth" });
    };
    return (
        <div className="pro-imagen">
            <div className="pro-imagen__cabecera">
                <p id="pro-imagen-ayuda">
                    {elegida ? <>Elegiste <strong>{elegida.texto}</strong>. Así se verá tu actividad en Eventos cuando se publique.</>
                        : "Si no eliges una, usaremos la foto de su tipo."}
                </p>
                <div className="pro-imagen__controles">
                    <button type="button" className="perfil-boton perfil-boton--chico perfil-boton--contorno" onClick={() => mover(-1)} disabled={deshabilitado}>Anterior</button>
                    <button type="button" className="perfil-boton perfil-boton--chico perfil-boton--contorno" onClick={() => mover(1)} disabled={deshabilitado}>Siguiente</button>
                </div>
            </div>
            <div className="pro-imagen__pista" ref={pista} role="radiogroup" aria-labelledby="pro-imagen-titulo" aria-describedby="pro-imagen-ayuda">
                {imagenesActividad.map((imagen) => (
                    <label key={imagen.clave} className={`pro-imagen__opcion${valor === imagen.clave ? " pro-imagen__opcion--activa" : ""}`}>
                        <input type="radio" name="pro-imagen" value={imagen.clave} checked={valor === imagen.clave}
                            onChange={() => alCambiar(imagen.clave)} disabled={deshabilitado} />
                        <img src={imagen.foto} alt="" loading="lazy" decoding="async" />
                        <span>{imagen.texto}</span>
                    </label>
                ))}
            </div>
            {elegida && (
                <button type="button" className="pro-imagen__quitar" onClick={() => alCambiar("")} disabled={deshabilitado}>
                    Quitar la foto elegida
                </button>
            )}
        </div>
    );
}

// En el seguimiento: la foto que eligió para su actividad (si eligió una).
export function FotoElegida({ descripcion }: { descripcion?: string | null }) {
    const imagen = imagenPorClave(leerDescripcionPropuesta(descripcion).dato("Imagen elegida"));
    if (!imagen) return null;
    return (
        <figure className="pro-imagen__elegida">
            <img src={imagen.foto} alt="" />
            <figcaption>Imagen elegida: {imagen.texto}</figcaption>
        </figure>
    );
}
