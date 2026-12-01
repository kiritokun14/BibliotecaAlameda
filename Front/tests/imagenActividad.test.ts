import { describe, expect, it } from "vitest";
import { fotoDeActividad, imagenesActividad, imagenPorClave } from "../src/servicios/imagenesActividad";
import { adaptarPropuesta, leerDescripcionPropuesta } from "../src/servicios/propuestasUsuario";
import { propuestaDesdeSolicitud, propuestaVacia } from "../src/pages/publico/proponer/datos";
import { eventosPortada } from "../src/pages/publico/inicio/eventosPortada";
import type { ActividadPublica } from "../src/servicios/actividades";
import type { SolicitudAtencion } from "../src/servicios/tramites";

// Las mismas claves que acepta Supabase/imagen_actividad.sql (ck_actividad_imagen)
const CLAVES_BASE = ["sala-lectura", "acervo-solon", "area-infantil", "recepcion", "estanteria-circular",
    "vista-jardin", "pasillo-acervo", "mesas-infantiles", "acervo-ventanal"];

describe("Imagen de la actividad elegida en el carrusel", () => {
    it("el catálogo del carrusel coincide con las claves de la base", () => {
        expect(imagenesActividad.map((i) => i.clave).sort()).toEqual([...CLAVES_BASE].sort());
        expect(new Set(imagenesActividad.map((i) => i.foto)).size).toBe(imagenesActividad.length);
    });

    it("usa la foto elegida y, si no hay o no existe, la de respaldo", () => {
        expect(fotoDeActividad("vista-jardin", "respaldo")).toBe(imagenPorClave("vista-jardin")!.foto);
        expect(fotoDeActividad(null, "respaldo")).toBe("respaldo");
        expect(fotoDeActividad("otra", "respaldo")).toBe("respaldo");
    });

    it("la propuesta guarda la clave en el pie de la descripción y se recupera al editar", () => {
        const datos = { ...propuestaVacia("Ana", "3111234567"), titulo: "Club", descripcion: "Texto", participantes: "5", imagen: "pasillo-acervo" };
        const enviada = adaptarPropuesta(datos);
        expect(leerDescripcionPropuesta(enviada.descripcion).dato("Imagen elegida")).toBe("pasillo-acervo");
        const solicitud = { id: "p1", tituloPropuesta: "Club", descripcion: enviada.descripcion } as SolicitudAtencion;
        expect(propuestaDesdeSolicitud(solicitud).imagen).toBe("pasillo-acervo");
    });

    it("sin foto elegida, la descripción queda como antes", () => {
        const enviada = adaptarPropuesta({ ...propuestaVacia("Ana", "3111234567"), descripcion: "Texto", participantes: "5" });
        expect(enviada.descripcion).not.toContain("Imagen elegida");
        expect(propuestaDesdeSolicitud({ id: "p", descripcion: enviada.descripcion } as SolicitudAtencion).imagen).toBe("");
    });

    it("la portada de Inicio respeta la foto elegida aunque se repita", () => {
        const actividad = (folio: string, fecha: string): ActividadPublica => ({
            folio, slug: folio, estado: "publicada", actualizado: "", publicadaEl: null, sesiones: [],
            nombre: folio, tipo: "Club", descripcion: "", fecha, inicio: "10:00", fin: "12:00", espacio: "", cupo: "20",
            inscripcion: true, publico: "Todo público", responsable: "", materiales: "", imagen: "vista-jardin",
        });
        const eventos = eventosPortada([actividad("A", "2026-11-20"), actividad("B", "2026-11-21")], "2026-11-11", { fecha: "2026-11-11", hora: "08:00" });
        expect(eventos.map((e) => e.imagen)).toEqual([imagenPorClave("vista-jardin")!.foto, imagenPorClave("vista-jardin")!.foto]);
    });
});
