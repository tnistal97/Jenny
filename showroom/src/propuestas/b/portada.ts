import { trabajos, type Trabajo } from '@base/contenido';

/** La foto de la portada. Los encuadres son los del catálogo; `pos` dice qué parte queda si el marco es más angosto. */
interface Marco { vista: string; pos: string; zoom?: string }
export interface FotoDePortada { id: string; ancha: Marco; celular: Marco }

/** La portada aguanta cualquier foto y se cambia acá: ninguna tiene permiso escrito todavía. */
export const portadas = {
  f10: { id: 'f10', ancha: { vista: 'completa', pos: '0 33%', zoom: '101.5%' }, celular: { vista: 'retrato', pos: '66% 0' } },
  f02: { id: 'f02', ancha: { vista: 'tapa-horizontal', pos: '60% 0' }, celular: { vista: 'tapa-vertical', pos: '58% 0' } },
} satisfies Record<string, FotoDePortada>;

export const conFoto = (id: string): Trabajo | undefined => trabajos.find((t) => t.fotos.some((f) => f.id.toLowerCase() === id));
const elegida: FotoDePortada = portadas.f10;
export const portada = { foto: elegida, trabajo: conFoto(elegida.id) };
