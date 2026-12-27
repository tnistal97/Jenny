import { anchoLegible, destacados, encuadres, trabajos, type Trabajo } from '@base/contenido';
import { palabraDe, sumar, type Item, type Pieza, type Toma } from './fila';
import { medir } from './letra';
import { portada } from './portada';

// Cada fila es un montaje: plano general, palabra, primer plano. En el celular la foto va de borde a borde y la
// palabra comparte el renglón con un acercamiento. Estos siete están elegidos a mano; el resto se arma solo.
const P = 'palabra' as const;
const A_MANO: Record<string, { items: Item[]; media?: boolean }> = {
  'sombra-lila-metalizada': { items: [{ foto: 'f03', ancho: 'completa', celular: 'tapa-horizontal', borde: true }, P, { foto: 'f03', ancho: 'cara', celular: 'ojos' }] },
  'cejas-hacia-arriba': { items: [{ foto: 'f10', ancho: 'cara', celular: 'ojos-cejas' }, P, { foto: 'f10', ancho: 'completa', celular: 'tapa-horizontal', borde: true }] },
  'labio-coral-a-pincel': { items: [{ foto: 'f09', ancho: 'horizontal', celular: 'horizontal', borde: true }, P, { foto: 'f06', ancho: 'retrato', celular: 'cara' }] },
  'piel-satinada': { items: [{ foto: 'f04', ancho: 'cara', celular: 'ojos' }, P, { foto: 'f04', ancho: 'horizontal', celular: 'horizontal', borde: true }] },
  'labio-rosa-ladrillo': { items: [{ foto: 'f02', ancho: 'tapa-horizontal', celular: 'tapa-horizontal', borde: true }, P] },
  'labio-cacao-de-noche': { items: [P, { foto: 'f05', ancho: 'tapa-vertical', celular: 'horizontal', borde: true }], media: true },
  'rubor-alto-y-linea-corta': { items: [{ foto: 'f07', ancho: 'tapa-vertical', celular: 'tapa-vertical' }, P], media: true },
};

/** El primero de esos encuadres que la foto tenga. Todas tienen «completa». */
export const primero = (foto: string, ...cuales: string[]) => cuales.find((c) => encuadres(foto).includes(c)) ?? 'completa';

/** Un trabajo recién cargado: la tapa apaisada, su palabra y, si la foto da, un primer plano. */
function sola(t: Trabajo): Pick<Pieza, 'items'> {
  const [foto, otra] = [t.portada, ...t.fotos.map((f) => f.id).filter((id) => id !== t.portada)].map((id) => id.toLowerCase()) as [string, string?];
  const general: Toma = { foto, ancho: primero(foto, 'tapa-horizontal'), celular: primero(foto, 'tapa-horizontal'), borde: true };
  const cerca: Toma = otra
    ? { foto: otra, ancho: primero(otra, 'tapa-vertical'), celular: primero(otra, 'tapa-vertical') }
    : { foto, ancho: primero(foto, 'cara', 'detalle-rostro', 'retrato'), celular: primero(foto, 'cara', 'detalle-rostro', 'retrato') };
  const palabra = palabraDe(t);
  const alternada = t.orden % 2 === 0;
  const conDos: Item[] = alternada ? [cerca, P, general] : [general, P, cerca];
  // El primer plano entra si no achica la fila: tiene que dar para 300 px de alto junto a una palabra que no sea muy larga.
  const da = cerca.ancho !== general.ancho && medir(palabra).k < 1.7 && sumar({ palabra, items: conDos }).ancho.tope >= 300 && anchoLegible(cerca.foto, cerca.ancho) > 200;
  return { items: da ? conDos : alternada ? [P, general] : [general, P] };
}

export const piezaDe = (t: Trabajo): Pieza => ({ trabajo: t, palabra: palabraDe(t), ...(A_MANO[t.slug] ?? sola(t)) });

/** Las filas del tablero, en orden. Las piezas de media fila esperan a la siguiente que también lo sea. */
export function filasDe(lista: Trabajo[]): Pieza[][] {
  const filas: Pieza[][] = [];
  let espera: Pieza | undefined;
  for (const pieza of lista.map(piezaDe)) {
    if (!pieza.media) filas.push([pieza]);
    else if (espera) { filas.push([espera, pieza]); espera = undefined; } else espera = pieza;
  }
  return espera ? [...filas, [espera]] : filas;
}

/** Hasta nueve trabajos van todos en grande. Con más, en grande van los destacados y el reparto los muestra a todos. */
export const enGrande = trabajos.length <= 9 ? trabajos : destacados.slice(0, 9);
export const deInicio = destacados.filter((t) => t.slug !== portada.trabajo?.slug).slice(0, 3);
