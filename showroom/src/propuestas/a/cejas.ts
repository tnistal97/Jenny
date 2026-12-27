// La regla de toda la propuesta: una foto no se alinea por el borde, se cuelga por las cejas.
import { anchoLegible, vista } from '@base/contenido';

/** Altura de la línea de cejas en cada foto original, de 0 (arriba) a 1: el punto medio entre las dos, medido a ojo sobre la foto. */
const CEJAS: Record<string, number> = { f02: 0.206, f03: 0.326, f04: 0.281, f05: 0.146, f06: 0.425, f07: 0.326, f09: 0.193, f10: 0.259 };

/** Un punto del original (0 a 1, en vertical) dentro de un encuadre. Sin topes: unos labios quedan a su altura real, debajo de la línea. */
export function enEncuadre(id: string, encuadre: string, y: number): number {
  const [, arriba, , alto] = vista(id, encuadre).recorte;
  return (y - arriba) / alto;
}
/** Dónde pasa la línea en un encuadre. Si no hay cejas a la vista (un peinado de espaldas), la foto cuelga del borde de arriba. */
export const ceja = (id: string, encuadre: string) => (id in CEJAS ? enEncuadre(id, encuadre, CEJAS[id]!) : 0);
export const proporcion = (id: string, encuadre: string) => vista(id, encuadre).alto / vista(id, encuadre).ancho;
/** Lo más ancha que se puede mostrar sin que se note blanda. */
export const tope = (id: string, encuadre: string) => Math.floor(anchoLegible(id, encuadre) * 1.35);
