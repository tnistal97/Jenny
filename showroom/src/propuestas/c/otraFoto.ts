// La portada con cualquier otra foto. Sin pincel, la firma sale de la boca: una línea fina, igual a las de todo el
// sitio, baja por el mentón, deja la foto y se carga de tinta hasta ser la jota. Lo demás de la firma no cambia, y todo
// sigue en las coordenadas de la portada (1917 px de ancho, la foto termina a los 985).
import { anchoLegible, puntoEn, vista } from '@base/contenido';
import datos from '@contenido/proyectos.json';
import { apilada, CORTE, linea, PENDIENTE, SALIDA } from './firma';

/** Con `--u` en su máximo, una unidad mide 0,584 px (ver Portada.astro). */
const UNIDAD_MAXIMA = 0.584;

export function otraFoto(foto: string, cual = 'completa') {
  const v = vista(foto, cual);
  const t = datos.proyectos.find((p) => p.notas.some((n) => n.foto === foto))!;
  const nota = t.notas.find((n) => n.foto === foto && n.rasgo.startsWith('Labios'))!;
  const boca = puntoEn(foto, cual, nota.punto)!;
  const [bx, by] = [boca.x * v.ancho, boca.y * v.alto];
  const cara = ((datos.fotos as unknown as Record<string, { cara: number[] }>)[foto]!.cara[2]! / v.recorte[2]) * v.ancho;
  // Todo lo grande que la foto aguanta sin verse blanda. Se corta debajo del mentón.
  const escala = (anchoLegible(foto, cual) * 1.34) / (v.ancho * UNIDAD_MAXIMA);
  const fin = Math.min(v.alto, Math.max(by + cara * 0.35, CORTE / escala));
  const sale = bx - PENDIENTE * (fin - by);
  const [x, y] = [SALIDA[0] - sale * escala, CORTE - fin * escala];
  const [px, py] = [SALIDA[0] + (bx - sale) * escala, CORTE - (fin - by) * escala];
  if (x > 350 || y > 1) throw new Error(`${foto} no llega a cubrir la portada: es chica o la boca está muy cerca del borde`);

  /** El asta: arranca con 1,5 px, sale de la foto con 2,5 y llega a la curva con todo su ancho. */
  const asta = ({ gancho: { desde: [ix, iy], hasta: [dx, dy], curva } }: typeof linea | typeof apilada) => {
    const n = (k: number) => k.toFixed(1);
    const eje = (yy: number) => SALIDA[0] - PENDIENTE * (yy - CORTE);
    const lado = (s: 1 | -1, fx: number, fy: number) => {
      const largo = fy - CORTE;
      return [
        [eje(py) + s * 1.4, py], [eje(CORTE) + s * 2.4, CORTE],
        [eje(CORTE + largo * 0.4) + s * 3.6, CORTE + largo * 0.4], [fx + PENDIENTE * largo * 0.42, fy - largo * 0.42], [fx, fy],
      ].map(([a, b]) => `${n(a!)} ${n(b!)}`);
    };
    const [i, d] = [lado(-1, ix!, iy!), lado(1, dx!, dy!)];
    return `M${i[0]}L${i[1]}C${i[2]} ${i[3]} ${i[4]}${curva}C${d[3]} ${d[2]} ${d[1]}L${d[0]}Z`;
  };
  return {
    foto, vista: cual, alt: v.alt, nota,
    ancho: v.ancho * escala, alto: v.alto * escala, x, y, px, py,
    /** Borde derecho de la foto: desde ahí se acomoda la columna de texto. Se recorta un pelo por prolijidad. */
    borde: Math.min(1917, x + v.ancho * escala - 10),
    linea: asta(linea), apilada: asta(apilada),
    trazo: (d: typeof linea | typeof apilada) => d.trazo.replace(/^M[\d.]+ [\d.]+/, `M${px.toFixed(1)} ${(py - 6).toFixed(1)}`),
  };
}
