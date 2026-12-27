import { creditosPendientes, oficiosDe, type Trabajo } from '@base/contenido';
import { enumerar } from '@base/mensajes';

/** jenny: lo hizo ella. otra: consta que lo hizo otra persona. falta: nadie lo confirmó. */
export interface Credito { rol: string; quien: string; estado: 'jenny' | 'otra' | 'falta' }

const ORDEN = ['Peinado', 'Fotografía', 'En la foto'];

/** El equipo de un trabajo, por rol y sin nombres ajenos. Sin un crédito escrito, tampoco se afirma el de Jenny. */
export function creditos(t: Trabajo): Credito[] {
  const oficios = oficiosDe(t);
  const pendientes = creditosPendientes(t);
  const resto = [...(pendientes.length ? pendientes : ORDEN.slice(0, 2))].sort((a, b) => ORDEN.indexOf(a) - ORDEN.indexOf(b));
  return [
    oficios.length ? { rol: enumerar(oficios), quien: 'Jenny Rojas', estado: 'jenny' } : { rol: 'Maquillaje', quien: 'a confirmar', estado: 'falta' },
    ...resto.map((rol): Credito => (rol === 'Peinado' && t.aclaracion ? { rol, quien: 'de otra persona del equipo', estado: 'otra' } : { rol, quien: 'a confirmar', estado: 'falta' })),
  ];
}

/** Lo mismo en una línea, para el pie de cada fila: lo que falta va junto. */
export function creditosEnLinea(t: Trabajo): Credito[] {
  const todos = creditos(t);
  const faltan = todos.filter((c) => c.estado === 'falta' && c.rol !== 'En la foto').map((c) => c.rol);
  const juntos = enumerar(faltan).toLowerCase();
  return [...todos.filter((c) => c.estado !== 'falta'), ...(faltan.length ? [{ rol: juntos.charAt(0).toUpperCase() + juntos.slice(1), quien: 'a confirmar', estado: 'falta' as const }] : [])];
}
