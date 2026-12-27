// Cómo se reparten los trabajos en renglones. Es la cartilla del oculista: uno, dos, y después de a cuatro.
// Siete entran en tres renglones; treinta, en nueve, siempre hacia abajo. En celular van de a dos.
// Si al final quedara uno suelto, el segundo renglón es de tres.
import type { Trabajo } from '@base/contenido';
import { ceja, proporcion, tope } from './cejas';

export interface Medida { encuadre: string; ancho: number; prop: number; ceja: number; tope: number }
export interface Pieza { t: Trabajo; id: string; grande: Medida; movil: Medida }
export interface Renglon { piezas: Pieza[]; linea: number; pares: Array<{ piezas: Pieza[]; linea: number }> }
/** Encuadres de un renglón y las formas de repartir el ancho entre ellos. */
interface Modelo { encuadres: string[]; repartos: number[][] }

const alta = 'tapa-vertical', ancha = 'tapa-horizontal', entera = 'completa';
const UNO: Modelo = { encuadres: [ancha], repartos: [[1]] };
const DOS: Modelo = { encuadres: [alta, ancha], repartos: [[0.42, 0.58], [0.38, 0.62], [0.35, 0.65]] };
const CUATRO: Modelo[] = [
  { encuadres: [alta, entera, alta, entera], repartos: permutar([0.3, 0.27, 0.24, 0.19]) },
  { encuadres: [entera, alta, entera, alta], repartos: permutar([0.31, 0.26, 0.24, 0.19]) },
];
const PAR: Modelo = { encuadres: [alta, entera], repartos: [[0.6, 0.4], [0.56, 0.44], [0.52, 0.48], [0.44, 0.56], [0.4, 0.6]] };

function permutar(x: number[]): number[][] {
  return x.length < 2 ? [x] : x.flatMap((v, i) => permutar([...x.slice(0, i), ...x.slice(i + 1)]).map((r) => [v, ...r]));
}
/** F03 en apaisado va con el encuadre que corta más arriba: entero muestra más escote que cara. Y si la foto entera es
 *  apaisada, en el lugar de una vertical va su recorte vertical. */
const encuadreDe = (id: string, encuadre: string) => (id === 'f03' && encuadre === ancha ? 'compartir' : encuadre === entera && proporcion(id, entera) < 1 ? alta : encuadre);
const medir = (id: string, encuadre: string, ancho: number): Medida => { const e = encuadreDe(id, encuadre); return { encuadre: e, ancho, prop: proporcion(id, e), ceja: ceja(id, e), tope: tope(id, e) }; };
/** La línea queda a la altura de la foto que más sobresale hacia arriba: ninguna se sale del renglón. */
const masAlta = (m: Medida[]) => Math.max(...m.map((x) => x.ancho * x.prop * Math.max(0, x.ceja)));

/** Cuánto se despegan entre sí los bordes de dos fotos vecinas. Dos pies a la misma altura parecen un error. */
function desparejo(m: Medida[]): number {
  const pie = (x: Medida) => x.ancho * x.prop * (1 - x.ceja), cabeza = (x: Medida) => x.ancho * x.prop * x.ceja;
  const vecinas = m.slice(1).map((x, i) => Math.min(Math.abs(pie(x) - pie(m[i]!)), 1.6 * Math.abs(cabeza(x) - cabeza(m[i]!))));
  // Y ninguna más ancha de lo que se ve nítida, en una página de 1440.
  return Math.min(1, ...vecinas) - (m.some((x) => x.ancho * 1300 > x.tope) ? 1 : 0);
}
function repartir(ids: string[], { encuadres, repartos }: Modelo): Medida[] {
  const n = ids.length;
  const opciones = repartos.map((r) => { const s = r.slice(0, n).reduce((a, b) => a + b, 0); return ids.map((id, i) => medir(id, encuadres[i]!, r[i]! / s)); });
  return opciones.reduce((mejor, o) => (desparejo(o) > desparejo(mejor) + 0.004 ? o : mejor));
}

export function armar(trabajos: Trabajo[], grande: Modelo, movil: Modelo = PAR, deCorrido = false): Renglon {
  const ids = trabajos.map((t) => t.portada.toLowerCase());
  const g = repartir(ids, grande);
  // En celular, de a pares; `deCorrido` es la fila que se desliza y lleva sus propios anchos.
  const m = deCorrido ? ids.map((id, i) => medir(id, movil.encuadres[i]!, movil.repartos[0]![i]!)) : [];
  if (!deCorrido) for (let i = 0; i < ids.length; i += 2) m.push(...(ids[i + 1] ? repartir(ids.slice(i, i + 2), i % 4 ? { ...movil, encuadres: [...movil.encuadres].reverse() } : movil) : [medir(ids[i]!, alta, ids.length === 1 ? 1 : 0.6)]));
  const piezas = trabajos.map((t, i) => ({ t, id: ids[i]!, grande: g[i]!, movil: m[i]! }));
  const pares = [];
  for (let i = 0; i < piezas.length; i += 2) { const par = piezas.slice(i, i + 2); pares.push({ piezas: par, linea: masAlta(par.map((p) => p.movil)) }); }
  return { piezas, linea: masAlta(g), pares };
}
export function enRenglones(trabajos: Trabajo[]): Renglon[] {
  const renglones = [armar(trabajos.slice(0, 1), UNO)];
  const hasta = trabajos.length % 4 === 0 ? 4 : 3;
  if (trabajos.length > 1) renglones.push(armar(trabajos.slice(1, hasta), hasta === 4 ? CUATRO[1]! : DOS, { ...PAR, encuadres: [alta, alta] }));
  for (let i = hasta, n = 0; i < trabajos.length; i += 4, n++) renglones.push(armar(trabajos.slice(i, i + 4), CUATRO[n % 2]!));
  return renglones;
}
/** Un renglón elegido a mano, que en celular se desliza. Cada foto: encuadre y ancho en escritorio, encuadre y ancho en celular. */
export const aMano = (trabajos: Trabajo[], fotos: Array<[string, number, string, number]>): Renglon =>
  armar(trabajos, { encuadres: fotos.map((f) => f[0]), repartos: [fotos.map((f) => f[1])] }, { encuadres: fotos.map((f) => f[2]), repartos: [fotos.map((f) => f[3])] }, true);
