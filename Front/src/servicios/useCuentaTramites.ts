import { useUsuario } from './sesion';

// Quién tiene la sesión (undefined = aún no se sabe; null = visitante). La fuente es servicios/sesion.ts.
export const useCuentaTramites = useUsuario;
