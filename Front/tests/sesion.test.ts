import { describe, expect, it } from 'vitest';
import { sesionGuardada } from '../src/servicios/sesion';

class Almacen {
    private datos = new Map<string, string>();
    get length() { return this.datos.size; }
    key(i: number) { return [...this.datos.keys()][i] ?? null; }
    getItem(k: string) { return this.datos.get(k) ?? null; }
    setItem(k: string, v: string) { this.datos.set(k, v); }
    removeItem(k: string) { this.datos.delete(k); }
    clear() { this.datos.clear(); }
}
const con = (clave: string, valor: string) => { const a = new Almacen(); a.setItem(clave, valor); return a as unknown as Storage; };
const sesion = JSON.stringify({ access_token: 'a', refresh_token: 'r', user: { id: 'u1', email: 'x@biblioteca.test' } });

describe('sesión guardada en el navegador', () => {
    it('se reconoce en localStorage o en sessionStorage', () => {
        expect(sesionGuardada([con('sb-proyecto-auth-token', sesion)])).toEqual({ usuario: 'u1', correo: 'x@biblioteca.test' });
        expect(sesionGuardada([con('otra', '1'), con('sb-proyecto-auth-token', sesion)])?.usuario).toBe('u1');
    });
    it('sin sesión, dañada o incompleta se trata como visitante', () => {
        expect(sesionGuardada([])).toBeNull();
        expect(sesionGuardada([undefined, con('otra', sesion)])).toBeNull();
        expect(sesionGuardada([con('sb-proyecto-auth-token', '{no es json')])).toBeNull();
        expect(sesionGuardada([con('sb-proyecto-auth-token', JSON.stringify({ user: { id: 'u1' } }))])).toBeNull();
    });
    it('el verificador del correo no cuenta como sesión', () => {
        expect(sesionGuardada([con('sb-proyecto-auth-token-code-verifier', sesion)])).toBeNull();
    });
    it('un almacén dañado no impide leer el otro', () => {
        expect(sesionGuardada([con('sb-a-auth-token', '{'), con('sb-a-auth-token', sesion)])?.usuario).toBe('u1');
    });
});
