// Cada nota va junto al recorte donde se ve lo que dice.
import type { Trabajo } from '@base/contenido';
type Detalle = Trabajo['detalles'][number];
type Nota = Trabajo['notas'][number];

const MUESTRA: Record<string, string[]> = {
  ojos: ['Ojos', 'Delineado', 'Pestañas', 'Cejas'],
  cejas: ['Cejas', 'Ojos', 'Delineado', 'Pestañas'],
  piel: ['Piel', 'Rubor'],
  labios: ['Labios'],
  perfil: ['Ojos'],
};
const general = (d: Detalle) => d.rasgo === 'rostro';

export function detallesConNotas(t: Trabajo): Array<{ detalle: Detalle; notas: Nota[] }> {
  const filas = t.detalles.map((detalle) => ({ detalle, notas: [] as Nota[] }));
  if (!filas.length) return [];
  for (const nota of t.notas) {
    const deLaFoto = filas.filter((f) => f.detalle.foto === nota.foto);
    const lugar = deLaFoto.find((f) => MUESTRA[f.detalle.rasgo]?.includes(nota.rasgo)) ?? deLaFoto.find((f) => general(f.detalle)) ?? filas.find((f) => general(f.detalle)) ?? filas.at(-1)!;
    lugar.notas.push(nota);
  }
  return filas;
}
