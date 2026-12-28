// La métrica de Six Caps. Con esto cada palabra sabe, al compilar, cuánto ancho ocupa por cada unidad de alto:
// entra en la cuenta de la fila como si fuera una foto más, sin medir nada en el navegador.
// Unidades: 2048 por cuadratín. La mayúscula mide 1728.
const EM = 2048;
const MAYUSCULA = 1728;
const ESPACIO = 237;

// Letra: [avance, aire a la izquierda, aire a la derecha]
const LETRA: Record<string, [number, number, number]> = {
  A: [448, 32, 32], B: [512, 64, 64], C: [512, 64, 64], D: [512, 64, 64], E: [384, 64, 32], F: [384, 64, 32], G: [512, 64, 64], H: [512, 64, 64], I: [288, 80, 80],
  J: [512, 64, 64], K: [480, 64, 32], L: [384, 64, 64], M: [640, 64, 64], N: [512, 64, 64], O: [512, 64, 64], P: [480, 64, 32], Q: [512, 64, 64], R: [512, 64, 64],
  S: [448, 32, 32], T: [448, 32, 32], U: [512, 64, 64], V: [448, 32, 32], W: [704, 32, 32], X: [416, 32, 32], Y: [448, 32, 32], Z: [352, 32, 32],
  Ñ: [512, 64, 64], Á: [448, 32, 32], É: [384, 64, 32], Í: [288, 80, 80], Ó: [512, 64, 64], Ú: [451, 67, 0], Ü: [451, 67, 0],
  0: [416, 32, 32], 1: [384, 32, 32], 2: [416, 32, 32], 3: [448, 32, 64], 4: [448, 32, 64], 5: [451, 64, 35], 6: [480, 64, 64], 7: [352, 32, 32], 8: [437, 32, 53], 9: [480, 64, 64],
  '.': [224, 32, 32], ',': [192, 32, 32], ':': [224, 32, 32],
};
/** Lo que sobresale por arriba (tildes) y por abajo (la cola de la Q, la coma), en altos de mayúscula. */
const SUBE: Record<string, number> = { Á: 0.32, É: 0.32, Í: 0.32, Ó: 0.32, Ú: 0.307, Ñ: 0.172, Ü: 0.147 };
const BAJA: Record<string, number> = { Q: 0.148, ',': 0.093 };

export interface Medida {
  /** Ancho de la tinta sobre alto de la mayúscula. */
  k: number;
  /** Aire propio de la primera letra, en em: se descuenta para que la tinta toque el margen. */
  izq: number;
  /** Lo que sobresalen una tilde y una cola, en altos de mayúscula. */
  sube: number;
  baja: number;
  /** Ancho entero, con su aire, en em. */
  em: number;
}

export function medir(texto: string): Medida {
  const letras = [...texto.toUpperCase()];
  // Un signo que no está en la tabla cuenta como una letra media: la fila queda apenas corrida, no rota.
  const de = (l: string) => (l === ' ' ? ([ESPACIO, 0, 0] as const) : (LETRA[l] ?? ([448, 32, 32] as const)));
  const izq = de(letras[0]!)[1];
  const der = de(letras.at(-1)!)[2];
  const avance = letras.reduce((suma, l) => suma + de(l)[0], 0);
  return { k: (avance - izq - der) / MAYUSCULA, izq: izq / EM, sube: Math.max(0, ...letras.map((l) => SUBE[l] ?? 0)), baja: Math.max(0, ...letras.map((l) => BAJA[l] ?? 0)), em: avance / EM };
}

/** Lo que lleva una tilde necesita más aire arriba. */
export const conTilde = (texto: string) => (medir(texto).sube > 0 ? 'con-tilde' : undefined);

/** El aire entre una foto y una palabra es el mismo que hay entre dos letras: la foto se compone como una letra más. */
export const AIRE = 128 / MAYUSCULA;
/** Entre dos fotos de la misma fila. */
export const JUNTA = 0.03;

export const cifra = (n: number) => Number(n.toFixed(4));
