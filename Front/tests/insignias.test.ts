import { describe, expect, it } from 'vitest';
import { insigniasDePuesto, insigniasDelResumen } from '../src/servicios/insignias';

const ids = (fila: { participaciones: number; insignias?: string[] }) => insigniasDePuesto(fila).map((i) => i.id);

describe('insignias de una persona del ranking', () => {
    it('sin datos del servidor, solo las que sus participaciones garantizan', () => {
        expect(ids({ participaciones: 0 })).toEqual([]);
        expect(ids({ participaciones: 1 })).toEqual(['primer-paso']);
        expect(ids({ participaciones: 3 })).toEqual(['primer-paso', 'lector-constante']);
        expect(ids({ participaciones: 12 })).toEqual(['primer-paso', 'lector-constante', 'explorador', 'asiduo']);
    });
    it('nunca inventa las de clubes, talleres, credencial o propuestas', () => {
        for (const id of ['club', 'taller', 'credencial', 'comunidad']) expect(ids({ participaciones: 50 })).not.toContain(id);
    });
    it('si el servidor las manda, son exactamente esas', () => {
        expect(ids({ participaciones: 12, insignias: ['club', 'credencial'] })).toEqual(['credencial', 'club']);
        expect(ids({ participaciones: 12, insignias: [] })).toEqual([]);
        expect(ids({ participaciones: 1, insignias: ['no-existe'] })).toEqual([]);
    });
    it('las propias salen del resumen de progreso', () => {
        const mias = insigniasDelResumen({ validas: 3, credencial: { vigente: true }, insignias: { clubes: 0, talleres: 3, propuestas: 0 } });
        expect(mias.filter((i) => i.obtenida).map((i) => i.id)).toEqual(['primer-paso', 'credencial', 'lector-constante', 'taller']);
    });
});
