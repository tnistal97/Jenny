import { encuadres, foto as datosDe, trabajos, vista, type Trabajo } from '@base/contenido';
import catalogo from '@contenido/fotos/catalogo.json';
import datos from '@contenido/proyectos.json';

export type Corte = 'entero' | 'ojos' | 'piel' | 'labios';
export const cortes: Array<{ id: Corte; nombre: string }> = [
  { id: 'entero', nombre: 'Entero' }, { id: 'ojos', nombre: 'Ojos y cejas' }, { id: 'piel', nombre: 'Piel' }, { id: 'labios', nombre: 'Labios' },
];

export const PROPORCION = 0.8;
/** Ancho máximo de cada cuadro en pantalla. Más grande, las fotos chicas se verían blandas. */
export const MAXIMO = 190;

type Punto = [number, number];
interface Ficha { id: string; ancho: number; alto: number; mostrarHasta: number }
const fichas = new Map((catalogo as unknown as Ficha[]).map((f) => [f.id, f]));
const caras = datos.fotos as unknown as Record<string, { cara?: [number, number, number] } | undefined>;

export interface Ventana { foto: string; vista: string; estilo: string; escala: number }

/** Una ventana dentro de la foto, servida con el encuadre más chico que la contiene. `ancho` es fracción del original. */
function ventana(id: string, [cx, cy]: Punto, ancho: number): Ventana {
  const f = fichas.get(id)!;
  // Si la foto no da para acercarse tanto, la cámara se queda un poco más lejos.
  const w = Math.max(ancho, MAXIMO / ((f.mostrarHasta * 1.34) / f.ancho) / f.ancho);
  const h = (w * f.ancho) / PROPORCION / f.alto;
  const candidatas = encuadres(id).map((n) => {
    const [rx, ry, rw, rh] = vista(id, n).recorte;
    const x = Math.min(Math.max(cx - w / 2, rx), rx + rw - w);
    const y = Math.min(Math.max(cy - h / 2, ry), ry + rh - h);
    return { n, x, y, r: [rx, ry, rw, rh], corrida: Math.abs(x - cx + w / 2) / w + Math.abs(y - cy + h / 2) / h, entra: rw >= w && rh >= h };
  }).filter((e) => e.entra);
  // Una foto demasiado apaisada para el cuadro se muestra entera, recortada por el centro.
  if (!candidatas.length) return { foto: id, vista: 'completa', escala: 1, estilo: 'width:100%;height:100%;object-fit:cover' };
  const mejor = Math.min(...candidatas.map((e) => e.corrida));
  const e = candidatas.filter((c) => c.corrida <= mejor + 0.02).sort((a, b) => a.r[2]! * a.r[3]! - b.r[2]! * b.r[3]!)[0]!;
  const escala = e.r[2]! / w;
  const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
  return { foto: id, vista: e.n, escala, estilo: `width:${pct(escala)};left:${pct((e.r[0]! - e.x) / w)};top:${pct((e.r[1]! - e.y) / h)}` };
}

const NOTA: Record<Exclude<Corte, 'entero'>, RegExp> = { ojos: /^(ojos|cejas)/i, piel: /^(piel|rubor)/i, labios: /^labios/i };

/**
 * Las cuatro tomas de un trabajo. La cámara no se mueve: el ancho es siempre el de la cara (marcada en cada foto) y
 * solo cambia dónde está el centro. Las distancias son proporciones de una cara de frente.
 */
export function tomasDe(t: Trabajo) {
  const id = t.portada.toLowerCase();
  const f = fichas.get(id)!;
  const { foco } = datosDe(id);
  const [cx, cy, w] = caras[t.portada.toUpperCase()]?.cara ?? [foco.x / 100, foco.y / 100, 0.22];
  const alto = f.ancho / f.alto; // para medir hacia abajo en anchos de cara
  const nota = (c: Exclude<Corte, 'entero'>) => t.notas.find((n) => NOTA[c].test(n.rasgo) && n.foto === t.portada) ?? t.notas.find((n) => NOTA[c].test(n.rasgo));
  const boca = nota('labios');
  const mejilla = (nota('piel')?.punto[0] ?? 0) > cx + w * 0.12 ? 1 : -1;
  const centros: Record<Corte, Punto> = {
    entero: [cx, cy],
    ojos: [cx, cy - w * 0.15 * alto],
    piel: [cx + mejilla * w * 0.25, cy + w * 0.13 * alto],
    labios: boca && boca.foto === t.portada ? [(boca.punto[0]! + cx) / 2, boca.punto[1]! - w * 0.04 * alto] : [cx, cy + w * 0.42 * alto],
  };
  return cortes.map(({ id: corte }) => {
    const texto = corte === 'entero' ? t.titulo : (nota(corte)?.texto ?? '');
    return { corte, texto, ...ventana(id, centros[corte], corte === 'entero' ? w * 1.75 : w) };
  });
}

export const reparto = (lista: Trabajo[] = trabajos) => lista.map((t) => ({ trabajo: t, tomas: tomasDe(t) }));
