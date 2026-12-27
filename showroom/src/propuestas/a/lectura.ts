// La lectura de una foto: qué encuadre se mira en la ficha y a qué altura cae cada nota.
import type { Trabajo } from '@base/contenido';
import { ceja, enEncuadre, proporcion, tope } from './cejas';

/** El encuadre principal de cada ficha. Los que no están usan `tapa-vertical`. */
const PRINCIPAL: Record<string, string> = { f03: 'retrato', f10: 'completa', f09: 'tapa-horizontal', f07: 'tapa-horizontal' };

export interface Lectura { id: string; encuadre: string; prop: number; ceja: number; tope: number; apaisada: boolean; filas: Array<{ rasgo: string; texto: string; y: number }>; antes: number }

export function leer(t: Trabajo): Lectura {
  const id = t.portada.toLowerCase(), encuadre = PRINCIPAL[id] ?? 'tapa-vertical';
  const linea = ceja(id, encuadre);
  const filas = t.notas
    .filter((n) => n.foto === t.portada)
    // La nota de las cejas va exactamente en la línea: es el punto medio entre las dos, no el de una sola.
    .map((n) => ({ rasgo: n.rasgo, texto: n.texto, y: n.rasgo === 'Cejas' ? linea : enEncuadre(id, encuadre, n.punto[1]!) }))
    .sort((a, b) => a.y - b.y);
  const prop = proporcion(id, encuadre);
  return { id, encuadre, prop, ceja: linea, tope: tope(id, encuadre), apaisada: prop < 1, filas, antes: filas.findIndex((f) => f.rasgo === 'Cejas') };
}
