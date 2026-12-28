import { creditosPendientes, oficiosDe, type Trabajo } from '@base/contenido';
import { enumerar } from '@base/mensajes';

export interface Credito { rol: string; quien: string; clase: 'jenny' | 'otra' }

const ORDEN = ['Peinado', 'Fotografía', 'En la foto'];

/** El equipo de un trabajo, por rol y sin nombres ajenos. Lo que nadie confirmó va aparte: solo se dice en la ficha. */
export function creditos(t: Trabajo): { constan: Credito[]; faltan: string[] } {
  const oficios = oficiosDe(t);
  const pendientes = creditosPendientes(t).sort((a, b) => ORDEN.indexOf(a) - ORDEN.indexOf(b));
  const deOtra = pendientes.filter((rol) => rol === 'Peinado' && t.aclaracion);
  return {
    constan: [
      ...(oficios.length ? [{ rol: enumerar(oficios), quien: 'Jenny Rojas', clase: 'jenny' as const }] : []),
      ...deOtra.map((rol) => ({ rol, quien: 'de otra persona del equipo', clase: 'otra' as const })),
    ],
    faltan: pendientes.filter((rol) => !deOtra.includes(rol)),
  };
}
