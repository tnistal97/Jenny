// La métrica de Six Caps, la letra altísima. Con esto cada palabra sabe, al armar la página, cuánto ancho ocupa por cada
// unidad de alto: entra en la cuenta de una fila como si fuera una foto más, sin medir nada en el navegador.
// Unidades: 2048 por cuadratín. La mayúscula mide 1728.
const EM = 2048;
const MAYUSCULA = 1728;

// Letra: [avance, aire a la izquierda, aire a la derecha]
const LETRA: Record<string, [number, number, number]> = {
  A: [448, 32, 32], B: [512, 64, 64], C: [512, 64, 64], D: [512, 64, 64], E: [384, 64, 32], F: [384, 64, 32], G: [512, 64, 64], H: [512, 64, 64], I: [288, 80, 80],
  J: [512, 64, 64], K: [480, 64, 32], L: [384, 64, 64], M: [640, 64, 64], N: [512, 64, 64], O: [512, 64, 64], P: [480, 64, 32], Q: [512, 64, 64], R: [512, 64, 64],
  S: [448, 32, 32], T: [448, 32, 32], U: [512, 64, 64], V: [448, 32, 32], W: [704, 32, 32], X: [416, 32, 32], Y: [448, 32, 32], Z: [352, 32, 32],
  Ñ: [512, 64, 64], Á: [448, 32, 32], É: [384, 64, 32], Í: [288, 80, 80], Ó: [512, 64, 64], Ú: [451, 67, 0], Ü: [451, 67, 0],
  0: [416, 32, 32], 1: [384, 32, 32], 2: [416, 32, 32], 3: [448, 32, 64], 4: [448, 32, 64], 5: [451, 64, 35], 6: [480, 64, 64], 7: [352, 32, 32], 8: [437, 32, 53], 9: [480, 64, 64],
  ' ': [237, 0, 0], '.': [224, 32, 32], ',': [192, 32, 32], ':': [224, 32, 32],
};
/** Lo que sobresale por arriba (tildes) y por abajo (la cola de la Q), en altos de mayúscula. */
const SUBE: Record<string, number> = { Á: 0.32, É: 0.32, Í: 0.32, Ó: 0.32, Ú: 0.307, Ñ: 0.172, Ü: 0.147 };
const BAJA: Record<string, number> = { Q: 0.148, ',': 0.093 };

export interface Medida {
  /** Ancho de la tinta sobre alto de la mayúscula. */
  k: number;
  /** Aire propio de la primera letra, en em: se descuenta para que la tinta toque el margen. */
  izq: number;
  sube: number;
  baja: number;
}
export function medir(texto: string): Medida {
  const letras = [...texto.toUpperCase()];
  // Un signo que no está en la tabla cuenta como una letra media: la fila queda apenas corrida, no rota.
  const de = (l: string | undefined) => LETRA[l ?? ' '] ?? [448, 32, 32];
  const [izq, der] = [de(letras[0])[1]!, de(letras.at(-1))[2]!];
  const avance = letras.reduce((suma, l) => suma + de(l)[0]!, 0);
  return { k: (avance - izq - der) / MAYUSCULA, izq: izq / EM, sube: Math.max(0, ...letras.map((l) => SUBE[l] ?? 0)), baja: Math.max(0, ...letras.map((l) => BAJA[l] ?? 0)) };
}

/** El aire entre una foto y una palabra es el mismo que hay entre dos letras: la foto se compone como una letra más. */
export const AIRE = 128 / MAYUSCULA;
export const cifra = (n: number) => Number(n.toFixed(4));
/** Lo que lleva una tilde necesita más aire arriba. */
export const conTilde = (texto: string) => (medir(texto).sube > 0 ? 'con-tilde' : undefined);

/** Renglones justificados al mismo ancho, como un afiche de tipos de madera: el que tiene menos letras sale más alto. */
const CALLE = 0.032; // aire entre renglones, en anchos de la pila
export function apilar(renglones: readonly string[]) {
  const medidas = renglones.map(medir);
  // Una tilde pide más aire arriba y la cola de una Q, más aire abajo. En el primer renglón la tilde sobresale.
  const aires = medidas.map((m, i) => {
    if (i === 0) return 0;
    const cola = medidas[i - 1]!.baja / medidas[i - 1]!.k;
    const tilde = m.sube / m.k;
    return cola || tilde ? cola + tilde + CALLE * 0.5 : CALLE;
  });
  const alto = medidas.reduce((s, m, i) => s + 1 / m.k + aires[i]!, 0);
  return { proporcion: 1 / alto, renglones: medidas.map((m, i) => ({ k: cifra(m.k), izq: cifra(m.izq), aire: cifra(aires[i]!) })) };
}

/**
 * Un título, partido en la palabra que vale la pena agrandar y lo que la acompaña en chico. Jenny los escribe desde el
 * panel, así que sale de la gramática y no de una lista: «para» señala para quién («maquillaje para PRODUCCIONES»); con «de»,
 * «en» o «con», lo que importa va antes («TRABAJOS de maquillaje»). Nulo: no hay una sola palabra, y va entero, en renglones.
 */
export interface TituloPartido { antes: string; grande: string; despues: string }
const CABE = 13;
const entra = (p: string | undefined): p is string => !!p && p.length >= 3 && p.length <= CABE && /^[\p{L}\d]+$/u.test(p);
export function partirTitulo(titulo: string): TituloPartido | null {
  const t = titulo.trim().replace(/\s+/g, ' ').replace(/\.$/, '');
  if (!t || /[¿?¡!«»"()]/.test(t)) return null;
  const palabras = t.split(' ');
  if (palabras.length <= 2 && t.length <= CABE && !palabras.some((p) => p.length < 3)) return { antes: '', grande: t, despues: '' };
  const [, antes, quien] = t.match(/^((?:.{2,28}\s)?para(?:\s(?:un|una|el|la|los|las|tu|tus))?)\s(\S+)$/i) ?? [];
  if (antes && entra(quien)) return { antes, grande: quien, despues: '' };
  const [, que, despues] = t.match(/^(\S+)\s((?:de|del|en|con|por|a)\s.{2,30})$/i) ?? [];
  return despues && entra(que) ? { antes: '', grande: que, despues } : null;
}
