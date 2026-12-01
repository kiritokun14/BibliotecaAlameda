import { describe, expect, it } from 'vitest';
import { destinoScroll } from '../src/components/destinoScroll';

const ir = (desde: string | null, hacia: string, mas: { hash?: string; regreso?: boolean } = {}) =>
    destinoScroll({ desde, hacia, hash: mas.hash ?? '', regreso: mas.regreso ?? false });

describe('posición de la página al navegar', () => {
    it('una página nueva empieza arriba, también en la misma sección y fuera del portal', () => {
        expect(ir('/', '/eventos')).toBe('arriba');
        expect(ir('/lecturas', '/lecturas/CN-0061')).toBe('arriba');
        expect(ir('/eventos', '/eventos/calendario')).toBe('arriba');
        expect(ir('/contacto', '/crear-cuenta')).toBe('arriba');
        expect(ir('/mi-perfil', '/iniciar-sesion')).toBe('arriba');
    });
    it('filtros y parámetros no mueven la página', () => {
        expect(ir('/lecturas', '/lecturas')).toBe('quieto');
        expect(ir('/espacios', '/espacios', { regreso: true })).toBe('quieto');
    });
    it('las secciones de Mi perfil y Acerca de se quedan donde estaban', () => {
        expect(ir('/mi-perfil', '/mi-perfil/eventos')).toBe('seccion');
        expect(ir('/acerca/historia', '/acerca/mision')).toBe('seccion');
    });
    it('atrás, adelante y recargar regresan a donde se dejó', () => {
        expect(ir('/lecturas/CN-0061', '/lecturas', { regreso: true })).toBe('regreso');
        expect(ir(null, '/noticias', { regreso: true })).toBe('regreso');
    });
    it('con ancla se va a ese elemento', () => {
        expect(ir('/mi-perfil/progreso', '/', { hash: '#ranking-semanal' })).toBe('ancla');
        expect(ir('/', '/', { hash: '#ranking-semanal' })).toBe('ancla');
    });
});
