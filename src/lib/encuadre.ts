// Qué parte de cada foto se muestra. Todo sale de dónde está la cara y de hasta qué ancho la foto se ve nítida: las que
// Jenny suba desde el panel llegan enteras y sin recortes, y se tienen que ver tan bien como las primeras.
import { type ImageView, plainRole, type SitePhoto, type SiteNote, type SiteProject } from '@/domain/sitio';
import type { Trait } from '@/domain/estados';

interface Rect { x: number; y: number; width: number; height: number }
type Punto = { x: number; y: number };
const ENTERA: Rect = { x: 0, y: 0, width: 1, height: 1 };
/** Una foto se muestra, como mucho, un tercio más ancha de lo que se ve nítida. */
const PASA = 1.34;

/** Una ventana sobre una foto: qué se ve, con qué archivo y hasta qué ancho en pantalla. */
export interface Ventana {
  foto: SitePhoto;
  /** El encuadre más chico que la contiene: menos peso y la misma nitidez. */
  vista: string;
  /** Ancho sobre alto. */
  forma: number;
  tope: number;
  /** Cuánto más ancha que la ventana es la imagen de adentro, y dónde cae. */
  escala: number; x: number; y: number;
  /** Qué parte del ancho ocupa la cara. */
  cara: number;
  /** Qué parte es de la foto original. */
  rect: Rect;
}

const completa = (foto: SitePhoto): ImageView => foto.views.completa!;
/** La foto original, en px, y la parte que se puede mostrar. */
function medidas(foto: SitePhoto) {
  const v = completa(foto), c = v.crop ?? ENTERA;
  return { ancho: v.width / c.width, alto: v.height / c.height, limite: c, /** Ancho nítido de la foto original entera. */ nitido: v.sharp / c.width };
}
const entre = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

/** `alcance`: la parte que tiene que traer el archivo, si es más que la que se ve. */
function sobre(foto: SitePhoto, r: Rect, forma: number, alcance = r): Ventana {
  // Solo el error de las cuentas: con más tolerancia, quedaba un filete sin foto en un borde.
  const roce = 1e-6;
  const [vista, v] = Object.entries(foto.views)
    .filter(([n, x]) => { const c = x.crop ?? ENTERA; return n !== 'compartir' && c.x <= alcance.x + roce && c.y <= alcance.y + roce && c.x + c.width >= alcance.x + alcance.width - roce && c.y + c.height >= alcance.y + alcance.height - roce; })
    .sort(([, a], [, b]) => (a.crop?.width ?? 1) * (a.crop?.height ?? 1) - (b.crop?.width ?? 1) * (b.crop?.height ?? 1))[0] ?? ['completa', completa(foto)];
  const c = v.crop ?? ENTERA;
  const escala = c.width / r.width;
  return { foto, vista, forma, tope: Math.floor((v.sharp / escala) * PASA), escala, x: (c.x - r.x) / r.width, y: (c.y - r.y) / r.height, cara: foto.face.width / r.width, rect: r };
}

/** Una ventana de cierta forma alrededor de un punto. `ancho`, en fracciones de la foto; `alto`, a qué altura de la ventana cae el punto. */
export function ventana(foto: SitePhoto, centro: Punto, ancho: number, forma: number, alto = 0.5): Ventana {
  const { ancho: w0, alto: h0, limite: l } = medidas(foto);
  const width = Math.min(ancho, l.width, (l.height * h0 * forma) / w0);
  const height = (width * w0) / (forma * h0);
  return sobre(foto, { x: entre(centro.x - width / 2, l.x, l.x + l.width - width), y: entre(centro.y - height * alto, l.y, l.y + l.height - height), width, height }, forma);
}
/** La misma ventana, con un archivo que alcance por si el marco se ensancha hasta esa forma sin cambiar de alto. */
export function conAire(v: Ventana, forma: number): Ventana {
  const { limite: l } = medidas(v.foto);
  const width = Math.min(l.width, (v.rect.width * forma) / v.forma);
  return sobre(v.foto, v.rect, v.forma, { ...v.rect, x: entre(v.rect.x + (v.rect.width - width) / 2, l.x, l.x + l.width - width), width });
}
/** Un encuadre que ya viene hecho. */
export function encuadre(foto: SitePhoto, vista = 'completa'): Ventana {
  const cual = foto.views[vista] ? vista : 'completa';
  const v = foto.views[cual]!, c = v.crop ?? ENTERA;
  return { foto, vista: cual, forma: v.width / v.height, tope: Math.floor(v.sharp * PASA), escala: 1, x: 0, y: 0, cara: foto.face.width / c.width, rect: c };
}
/** Cuánto se parecen dos ventanas, de 0 a 1: lo que comparten sobre lo que ocupan juntas. */
export function parecido(a: Ventana, b: Ventana): number {
  if (a.foto.id !== b.foto.id) return 0;
  const [r, s] = [a.rect, b.rect];
  const comun = Math.max(0, Math.min(r.x + r.width, s.x + s.width) - Math.max(r.x, s.x)) * Math.max(0, Math.min(r.y + r.height, s.y + s.height) - Math.max(r.y, s.y));
  return comun / (r.width * r.height + s.width * s.height - comun);
}
/** Si la foto no da para acercarse tanto, la cámara se queda más lejos: a `minimo` px de ancho se tiene que ver nítida. */
const alcanza = (foto: SitePhoto, ancho: number, minimo: number) => Math.max(ancho, minimo / (medidas(foto).nitido * PASA));

/** El primer plano: la cara entera, siempre a la misma distancia. */
export const cara = (foto: SitePhoto, forma = 0.8, minimo = 560, caras = 2) => ventana(foto, foto.face, alcanza(foto, foto.face.width * caras, minimo), forma, forma > 1.2 ? 0.48 : 0.45);

/** El plano general de una forma: el que se preparó, si es de esa forma; si no, todo lo que entre alrededor de la cara. */
export function plano(foto: SitePhoto, forma: number, elegida = 'completa'): Ventana {
  const v = foto.views[elegida];
  if (v && elegida !== 'completa' && Math.abs(Math.log(v.width / v.height / forma)) < 0.12) return encuadre(foto, elegida);
  return ventana(foto, foto.face, 1, forma, forma > 1.2 ? 0.42 : 0.38);
}

// ───────────────────────── las notas y los rasgos ─────────────────────────

const RASGO: Record<string, Trait> = {
  ojos: 'ojos', ojo: 'ojos', cejas: 'ojos', ceja: 'ojos', delineado: 'ojos', linea: 'ojos', pestanas: 'ojos', sombra: 'ojos', sombras: 'ojos', parpado: 'ojos', mirada: 'ojos',
  piel: 'piel', base: 'piel', rubor: 'piel', contorno: 'piel', iluminador: 'piel', bronzer: 'piel', pecas: 'piel', labios: 'labios', labio: 'labios', labial: 'labios', boca: 'labios', gloss: 'labios',
};
/** De qué parte de la cara habla. Nulo si no es de ninguna: unas uñas no van en la vista de los ojos. */
export const rasgoDe = (n: Pick<SiteNote, 'trait'>): Trait | null => RASGO[plainRole(n.trait).split(/[ ,]/)[0]!] ?? null;
/** Lo que hizo Jenny, en el orden en que se lee. Lo de otra persona se dice en los créditos. */
export const notasDe = (t: Pick<SiteProject, 'notes'>) => t.notes.filter((n) => !n.other && n.text);
/** La nota de un rasgo: la que tiene el color medido, si hay. */
export const notaDe = (t: Pick<SiteProject, 'notes'>, rasgo: Trait): SiteNote | undefined => { const suyas = notasDe(t).filter((n) => rasgoDe(n) === rasgo); return suyas.find((n) => n.tone && !/^rubor/i.test(n.trait)) ?? suyas[0]; };

/**
 * Un rasgo de cerca, en la portada de un trabajo. La cámara no se mueve: solo cambia dónde está el centro. Las distancias son
 * proporciones de una cara de frente, medidas en anchos de cara.
 */
export function rasgo(t: Pick<SiteProject, 'notes' | 'cover'>, cual: Trait, forma = 0.8, minimo = 190, caras = 1.05): Ventana {
  const foto = t.cover.photo;
  const { x, y, width: w } = foto.face;
  const { ancho, alto } = medidas(foto);
  const baja = ancho / alto; // para medir hacia abajo en anchos de cara
  const punto = (r: Trait) => t.notes.find((n) => !n.other && rasgoDe(n) === r && n.point?.photoId === foto.id)?.point;
  const ojo = punto('ojos');
  const boca = punto('labios') ?? foto.mouth;
  const mejilla = (punto('piel')?.x ?? 0) > x + w * 0.12 ? 1 : -1;
  const ojos = { x, y: y - w * 0.15 * baja };
  const centro: Record<Trait, Punto> = {
    // Si la nota marcó el ojo lejos de donde tendría que estar, es la cara la que está marcada a ojo: vale el punto de la nota.
    ojos: ojo && Math.hypot(ojo.x - ojos.x, (ojo.y - ojos.y) / baja) > w * 0.6 ? ojo : ojos,
    piel: { x: x + mejilla * w * 0.25, y: y + w * 0.13 * baja },
    labios: boca ? { x: (boca.x + x) / 2, y: boca.y - w * 0.04 * baja } : { x, y: y + w * 0.42 * baja },
  };
  return ventana(foto, centro[cual], alcanza(foto, w * caras, minimo), forma);
}
