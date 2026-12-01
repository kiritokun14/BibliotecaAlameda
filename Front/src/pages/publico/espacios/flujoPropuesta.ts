import type { DatosPropuesta } from "../proponer/datos";

export type FlujoPropuesta = {
    ruta: string;
    datos: DatosPropuesta;
    motivoCambio: string;
    folio?: string;
};

export type RegresoPropuesta = {
    reserva: FlujoPropuesta;
};
