// Qué le pasa a cada foto, en palabras. La regla que manda está en la base; esto la cuenta.
import type { PanelPhoto } from '@/server/fotos/gestion';
import type { PhotoBlocker } from '@/server/fotos/permisos';
import { enumerar } from '@/domain/mensajes';
import { type SitePhoto, UNMARKED_FACE } from '@/domain/sitio';
import { diaCercano } from './palabras';

/** La foto como viaja al navegador: con la fecha como texto. */
export type Foto = Omit<PanelPhoto, 'createdAt'>;
export const sinFecha = ({ createdAt: _, ...f }: PanelPhoto): Foto => f;

/** La cara: su centro, de 0 a 100, y qué parte del ancho de la foto ocupa. Sin ancho, nadie la marcó todavía. */
export interface MarcaDeCara { focalX: number; focalY: number; faceWidth: number | null }
export const marcaDe = (f: Pick<Foto, 'focal' | 'faceWidth'>): MarcaDeCara => ({ focalX: f.focal.x, focalY: f.focal.y, faceWidth: f.faceWidth });
/** La foto como la recibe el sitio, para mostrar en el panel cómo la va a recortar. */
export const comoSitio = (f: Foto, m: MarcaDeCara): SitePhoto => ({
  id: f.id, focal: { x: m.focalX, y: m.focalY }, face: { x: m.focalX / 100, y: m.focalY / 100, width: m.faceWidth ?? UNMARKED_FACE }, share: null,
  views: Object.fromEntries(f.views.map((v) => [v.id, { name: v.name, alt: v.alt, width: v.width, height: v.height, color: f.color, crop: v.crop, sharp: v.sharp, files: [] }])),
});

const FALTA: Record<Exclude<PhotoBlocker, 'rechazada' | 'retirada' | 'vencida'>, string> = {
  archivo: 'terminar de prepararla', descripcion: 'la descripción', persona: 'el permiso de quien aparece', autor: 'el permiso de quien la sacó',
};
export const tienePermiso = (f: Pick<Foto, 'subjectPermission' | 'authorPermission'>) =>
  (f.subjectPermission === 'autorizada' || f.subjectPermission === 'no_aparece') && (f.authorPermission === 'autorizada' || f.authorPermission === 'propia');

/** «Se puede mostrar», «Se ve hasta el 26 ene», «Falta el permiso de quien la sacó». */
export function estadoDeFoto(f: Foto): string {
  if (f.retired) return 'Retirada';
  if (f.blockers.includes('rechazada')) return 'Dijeron que no';
  if (f.blockers.length === 0) return tienePermiso(f) ? 'Se puede mostrar' : `Se ve hasta ${f.provisionalUntil ? `el ${diaCercano(f.provisionalUntil)}` : 'que se venza'}`;
  const faltan = f.blockers.flatMap((b) => (b in FALTA ? [FALTA[b as keyof typeof FALTA]] : []));
  return `${f.blockers.includes('vencida') ? 'Se venció el plazo. ' : ''}Falta ${enumerar(faltan)}`;
}
/** Lo mismo, en dos o tres palabras para la grilla. */
export function estadoCorto(f: Foto): string {
  if (f.retired) return 'Retirada';
  if (f.blockers.includes('rechazada')) return 'Dijeron que no';
  if (f.blockers.length === 0) return tienePermiso(f) ? 'Con permiso' : f.provisionalUntil ? `Hasta el ${diaCercano(f.provisionalUntil)}` : 'Por un plazo';
  if (f.blockers.includes('vencida')) return 'Plazo vencido';
  if (f.blockers.includes('persona') || f.blockers.includes('autor')) return 'Falta permiso';
  return f.blockers.includes('archivo') ? 'Sin preparar' : 'Falta descripción';
}

export interface Falta { texto: string; /** Sección de la pantalla donde se completa. */ ir: string }
/** Lo que falta en las fotos de un trabajo, junto y no foto por foto. */
export function faltaEnFotos(fotos: readonly Foto[], /** Ya marcó que dijeron que sí, pero no anotó quién. */ sinConstancia = false): Falta[] {
  const con = (b: PhotoBlocker) => fotos.flatMap((f, i) => (f.blockers.includes(b) ? [i + 1] : []));
  const donde = (n: number[]) => (n.length === fotos.length ? '' : n.length === 1 ? `, en la foto ${n[0]}` : `, en las fotos ${enumerar(n.map(String))}`);
  const una = (n: number[]) => (n.length === 1 ? `la foto ${n[0]}` : `las fotos ${enumerar(n.map(String))}`);
  const out: Falta[] = [];
  const [archivo, persona, autor, rechazada, retirada, vencida] = [con('archivo'), con('persona'), con('autor'), con('rechazada'), con('retirada'), con('vencida')];
  if (archivo.length) out.push({ texto: `Falta que ${archivo.length === 1 ? 'termine' : 'terminen'} de prepararse ${una(archivo)}.`, ir: 'fotos' });
  if (retirada.length) out.push({ texto: `Retiraste ${una(retirada)}: sacala de este trabajo o recuperala en Fotos.`, ir: 'fotos' });
  if (rechazada.length) out.push({ texto: `Hay un «no» registrado en ${una(rechazada)}: hay que sacarla de este trabajo.`, ir: 'fotos' });
  if (vencida.length) out.push({ texto: `Se venció el plazo de ${una(vencida)}: falta la constancia del permiso.`, ir: 'permisos' });
  if (sinConstancia) return [...out, { texto: 'Falta anotar quién dijo que sí, por dónde y cuándo.', ir: 'constancia' }];
  if (persona.length) out.push({ texto: `Falta el permiso de quien aparece${donde(persona)}.`, ir: 'permisos' });
  if (autor.length) out.push({ texto: `Falta el permiso de quien sacó ${fotos.length === 1 ? 'la foto' : 'las fotos'}${donde(autor)}.`, ir: 'permisos' });
  return out;
}

/** No frena la publicación: sin la marca, el sitio recorta con más aire. */
export function faltaMarcar(fotos: ReadonlyArray<Foto | undefined>): string | null {
  const n = fotos.flatMap((f, i) => (f && f.views.length > 0 && f.faceWidth === null ? [String(i + 1)] : []));
  if (n.length === 0) return null;
  return `Falta marcar la cara en ${fotos.length === 1 ? 'la foto' : n.length === fotos.length ? 'todas las fotos' : n.length === 1 ? `la foto ${n[0]}` : `las fotos ${enumerar(n)}`}. ${n.length === 1 ? 'Tocala' : 'Tocá cada una'}: el sitio recorta a su alrededor.`;
}

/** La descripción que se propone sola. Si ella la cambia, no se toca más. */
export const descripcionPropuesta = (titulo: string, i: number, total: number) => (total > 1 ? `${titulo}, foto ${i + 1} de ${total}` : titulo);
export const esPropuesta = (alt: string | null) => !alt || /, foto \d+ de \d+$/.test(alt);

/** Lo justo para elegir una foto: miniatura, encuadres y si ya se puede mostrar. */
export interface FotoParaElegir { id: string; thumb: string | null; alt: string | null; focal: { x: number; y: number }; vistas: Array<{ id: string; name: string; src: string; mini: string; width: number; height: number }>; /** Se puede mostrar hoy. */ lista: boolean; /** Con los dos permisos, no por un plazo. */ firme: boolean; estado: string }
export const paraElegir = (f: Foto): FotoParaElegir => ({
  id: f.id, thumb: f.thumb, alt: f.alt, focal: f.focal, vistas: f.views.map(({ id, name, src, mini, width, height }) => ({ id, name, src, mini, width, height })),
  lista: f.blockers.length === 0, firme: f.blockers.length === 0 && tienePermiso(f), estado: estadoCorto(f),
});
