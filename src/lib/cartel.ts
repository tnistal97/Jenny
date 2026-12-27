// Cada trabajo es una fila de afiche: un plano general, su palabra y el maquillaje de cerca. Las dos fotos llevan el alto
// entero y la palabra, dos tercios: manda la foto. Las cuentas se hacen al armar la página, con reglas: ningún trabajo está
// compuesto a mano, porque Jenny los cambia desde el panel.
import type { SitePhoto, SiteProject } from '@/domain/sitio';
import { cara, conAire, plano, rasgo, type Ventana } from './encuadre';
import { AIRE, cifra, medir } from './letra';

export interface Fila {
  t: SiteProject;
  /** En pantalla ancha: las piezas en orden y cuánto mide de alto la palabra, comparada con las fotos. `largo`: hasta dónde llega, en px. */
  general: Ventana; cerca: Ventana | null; alReves: boolean; e: number; suma: number; tope: number; largo: number;
  /** En el celular la foto va de borde a borde; debajo, la palabra y un rasgo de cerca, los dos del mismo alto. */
  parada: Ventana; rasgo: Ventana | null; sumaCel: number;
  k: number; izq: number; sube: number;
}

/** La palabra mide dos tercios del alto de las fotos. Si es muy larga, menos: nunca ocupa más de un tercio de la superficie de ellas. */
const ALTO = 2 / 3, PESO = 1 / 3;
/** El primer plano: su forma, la que toma cuando sobra ancho y, en px, hasta dónde se tiene que ver nítido (la cámara se aleja lo justo). */
const CERCA = 1.25, ANCHA = 2.4, NITIDO = 500;
/** Si sale de la misma foto que el plano general, la cara se tiene que ver al menos así de más grande. Si no, no enseña nada nuevo. */
const VECES = 1.5;
/** Alto de la palabra en el celular, en px, y ancho útil de un celular común. */
const BAJO = 122, CELULAR = 362;

/** Lo que mide la cara en pantalla, en altos de fila. */
const enPantalla = (v: Ventana) => v.cara * v.forma;

/** `acerca`: de cerca se ve el rasgo que manda en ese trabajo o, si la página ya muestra los rasgos en otra parte, la cara. */
export type Acerca = 'rasgo' | 'cara';

export function fila(t: SiteProject, i: number, acerca: Acerca = 'rasgo'): Fila {
  const foto = t.cover.photo;
  const general = plano(foto, 1.5, t.cover.horizontal);
  const deCerca = (f: SitePhoto, forma: number, minimo: number) => rasgo({ notes: t.notes, cover: { ...t.cover, photo: f } }, t.traits[0] ?? 'ojos', forma, minimo);
  const primerPlano = (f: SitePhoto) => (acerca === 'cara' ? cara(f, 1, NITIDO * 0.9, 1.7) : deCerca(f, CERCA, NITIDO));
  // De las otras fotos del trabajo, la que deja acercarse más. Si no hay otra, la misma, siempre que muestre algo distinto.
  const [otra] = t.photos.filter((f) => f.photo.id !== foto.id).map((f) => primerPlano(f.photo)).sort((a, b) => b.cara - a.cara);
  const propia = primerPlano(foto);
  const elegida = otra ?? (enPantalla(propia) >= enPantalla(general) * VECES ? propia : null);
  const cerca = elegida && conAire(elegida, ANCHA);

  const m = medir(t.word);
  const fotos = general.forma + (cerca?.forma ?? 0);
  const e = cifra(Math.min(ALTO, Math.sqrt((PESO * fotos) / m.k)));
  const suma = fotos + m.k * e + AIRE * (cerca ? 2 : 1);
  const tope = Math.floor(Math.min(general.tope / general.forma, cerca ? cerca.tope / cerca.forma : Infinity, 620));

  const lugar = CELULAR / BAJO - m.k - AIRE;
  const chico = lugar > 0.75 ? deCerca(otra?.foto ?? foto, Math.min(2.2, lugar), 200) : null;
  return {
    t, general, cerca, alReves: i % 2 === 1, e, suma: cifra(suma), tope,
    // Cuando la fila ya no puede crecer sin perder nitidez, el ancho que sobra es para el primer plano: muestra más, no más grande.
    largo: Math.floor(tope * (suma + (cerca ? cerca.forma * (cerca.escala - 1) : 0))),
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
