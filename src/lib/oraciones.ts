// Un texto que nombra trabajos: «[Un lila metalizado](sombra-lila-metalizada) que rodea el ojo».

/** Las claves de los trabajos que nombra, en orden y sin repetir. */
export const nombrados = (texto: string): string[] => [...new Set([...texto.matchAll(/\]\(([a-z0-9-]+)\)/g)].map((m) => m[1]!))];

/** El texto sin las oraciones que hablan solo de trabajos que no se ven: contarían algo que nadie puede mirar. */
export const sinAusentes = (texto: string, seVe: (clave: string) => boolean): string =>
  texto.split(/(?<=[.!?])\s+/).filter((o) => nombrados(o).length === 0 || nombrados(o).some(seVe)).join(' ');

/** Lo que queda del texto al sacar los enlaces bien escritos. */
export const sinEnlaces = (texto: string): string => texto.replace(/\[[^\][]+\]\([a-z0-9-]+\)/g, '');
/** Las palabras solas, sin nada de la escritura del enlace, ni entero ni a medias. */
export const soloPalabras = (texto: string): string => texto.replace(/\]\([a-z0-9-]*\)?/g, '').replace(/[[\]]/g, '').trim();
