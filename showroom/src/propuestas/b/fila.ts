import { anchoLegible, PALABRA, vista, type Trabajo } from '@base/contenido';
import { AIRE, cifra, JUNTA, medir } from './letra';

/** Una foto de la fila: un encuadre para pantalla ancha y otro para el celular. */
export interface Toma { foto: string; ancho: string; celular: string; /** En el celular va sola, de borde a borde. */ borde?: boolean }
export type Item = 'palabra' | Toma;
/** Un trabajo en el tablero, en el orden en que se lee la fila. */
export interface Pieza { trabajo: Trabajo; palabra: string; items: Item[]; /** Comparte la fila con otro trabajo. */ media?: boolean }

const MENUDAS = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'para', 'por', 'sin', 'un', 'una', 'y']);
/** La palabra de cada trabajo. Si nadie la eligió, la primera del título que entre en una fila. */
export function palabraDe(t: Trabajo): string {
  if (PALABRA[t.slug]) return PALABRA[t.slug]!;
  const palabras = t.titulo.split(/[^\p{L}\d]+/u).filter((p) => p && !MENUDAS.has(p.toLowerCase()));
  return palabras.find((p) => p.length <= 9) ?? palabras[0] ?? 'Nuevo';
}
export const proporcion = (id: string, cual: string) => { const v = vista(id, cual); return v.ancho / v.alto; };
/** Ancho hasta el que una foto se puede mostrar: el nítido por 1,35, con un pelo de margen. */
export const topeDe = (id: string, cual: string) => anchoLegible(id, cual) * 1.34;

/**
 * La cuenta de la fila. Cada pieza vale su proporción (ancho sobre alto), incluida la palabra: el alto de la fila es
 * el ancho disponible sobre la suma, y todo queda justificado sin recortar ni deformar nada.
 */
export function sumar({ palabra: texto, items }: Pick<Pieza, 'palabra' | 'items'>) {
  const palabra = medir(texto);
  const contar = (lista: Item[], en: 'ancho' | 'celular') => {
    let suma = 0;
    let tope = Infinity;
    const partes = new Map<Item, { r: number; antes: number }>();
    lista.forEach((item, i) => {
      const antes = i === 0 ? 0 : item === 'palabra' || lista[i - 1] === 'palabra' ? AIRE : JUNTA;
      const r = item === 'palabra' ? palabra.k : proporcion(item.foto, item[en]);
      suma += antes + r;
      if (item !== 'palabra') tope = Math.min(tope, topeDe(item.foto, item[en]) / r);
      partes.set(item, { r: cifra(r), antes: cifra(antes) });
    });
    // Una palabra corta sola en el celular, de borde a borde, sería más alta que la foto que acompaña.
    if (lista.length === 1 && lista[0] === 'palabra' && palabra.k < 1.25) tope = 260;
    return { suma: cifra(suma), tope: Math.floor(Math.min(tope, 9999)), partes };
  };
  return { ancho: contar(items, 'ancho'), celular: contar(items.filter((i) => i === 'palabra' || !i.borde), 'celular'), sube: cifra(palabra.sube) };
}
