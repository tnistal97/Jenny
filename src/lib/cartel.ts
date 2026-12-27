// Cada trabajo es una fila de afiche: un plano general, su palabra y algo que se vea de cerca, todo del mismo alto. Las
// cuentas se hacen al armar la página, con reglas: ningún trabajo está compuesto a mano, porque Jenny los cambia desde el panel.
import type { SiteProject } from '@/domain/sitio';
import { cara, plano, rasgo, type Ventana } from './encuadre';
import { AIRE, cifra, medir } from './letra';

export interface Fila {
  t: SiteProject;
  /** En pantalla ancha: las piezas en orden y cuánto mide de alto la palabra, comparada con las fotos. */
  general: Ventana; cerca: Ventana | null; alReves: boolean; e: number; suma: number; tope: number;
  /** En el celular la foto va de borde a borde; debajo, la palabra y un rasgo de cerca, los dos del mismo alto. */
  parada: Ventana; rasgo: Ventana | null; sumaCel: number;
  k: number; izq: number; sube: number;
}

/** La palabra nunca pesa más que las fotos: ocupa, como mucho, la mitad de su superficie. */
const PESO = 0.5;
/** Alto de la palabra en el celular, en px, y ancho útil de un celular común. */
const BAJO = 122, CELULAR = 362;

/** Un primer plano vale al lado de su propia foto solo si muestra otra cosa: la cara, a más del doble; un rasgo, a casi el doble. */
const distinto = (cerca: Ventana, general: Ventana, veces: number) => cerca.cara >= general.cara * veces && cerca.tope >= 260;

export function fila(t: SiteProject, i: number): Fila {
  const foto = t.cover.photo;
  const otra = t.photos.find((f) => f.photo.id !== foto.id)?.photo;
  const general = plano(foto, 1.5, t.cover.horizontal);
  const principal = t.traits[0] ?? 'ojos';
  const candidata = otra ? cara(otra, 0.8, 360, 2.4) : cara(foto, 0.8, 340, 1.7);
  const deCerca = rasgo(t, principal, 1.25, 340);
  const cerca = otra || distinto(candidata, general, 2.1) ? candidata : distinto(deCerca, general, 1.8) ? deCerca : null;

  const m = medir(t.word);
  const fotos = general.forma + (cerca?.forma ?? 0);
  const justa = Math.sqrt((PESO * fotos) / m.k);
  const e = justa > 0.9 ? 1 : cifra(justa);
  const suma = fotos + m.k * e + AIRE * (cerca ? 2 : 1);

  const lugar = CELULAR / BAJO - m.k - AIRE;
  const chico = lugar > 0.75 ? rasgo(t, principal, Math.min(2.2, lugar), 200) : null;
  return {
    t, general, cerca, alReves: i % 2 === 1, e, suma: cifra(suma), tope: Math.floor(Math.min(general.tope / general.forma, cerca ? cerca.tope / cerca.forma : Infinity, 620)),
    parada: plano(foto, 0.8, t.cover.vertical), rasgo: chico, sumaCel: cifra(chico ? m.k + AIRE + chico.forma : m.k),
    k: cifra(m.k), izq: cifra(m.izq), sube: cifra(m.sube),
  };
}

/** Hasta nueve, todos en grande. Con más, en grande van los primeros, porque el orden lo pone Jenny, y el resto de un vistazo. */
const TODOS_HASTA = 9, EN_GRANDE = 5;
export const cuantosEnGrande = (n: number) => (n <= TODOS_HASTA ? n : EN_GRANDE);

// ───────────────────────── fotos enteras en filas ─────────────────────────

export interface Tira { suma: number; tope: number; partes: Array<{ suma: number; tope: number; fotos: Ventana[] }> }
const medida = (fotos: Ventana[]) => ({ suma: cifra(fotos.reduce((s, f) => s + f.forma, 0)), tope: Math.floor(Math.min(768, ...fotos.map((f) => f.tope / f.forma))) });

/** Parte la lista en filas, sin desordenarla: que cada una sume lo más cerca posible de `justo` y, si lleva varias, nunca más de `maximo`. */
function partir(fotos: Ventana[], justo: number, maximo: number): Ventana[][] {
  // Desde la última hacia atrás: la mejor manera de repartir lo que queda a partir de cada foto.
  const mejor: Array<{ costo: number; filas: Ventana[][] }> = [{ costo: 0, filas: [] }];
  for (let desde = fotos.length - 1; desde >= 0; desde--) {
    const opciones = fotos.slice(desde).map((_, i, cola) => {
      const esta = cola.slice(0, i + 1), { suma } = medida(esta), despues = mejor[i]!;
      return { costo: i > 0 && suma > maximo ? Infinity : Math.log(suma / justo) ** 2 + despues.costo, filas: [esta, ...despues.filas] };
    });
    mejor.unshift(opciones.reduce((a, b) => (b.costo < a.costo ? b : a)));
  }
  return mejor[0]!.filas;
}
/** Las fotos en filas para pantalla ancha, y cada fila partida otra vez para el celular. */
export const enFilas = (fotos: Ventana[]): Tira[] => partir(fotos, 2.6, 3.7).map((f) => ({ ...medida(f), partes: partir(f, 1.5, 1.65).map((parte) => ({ ...medida(parte), fotos: parte })) }));
