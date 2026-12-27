// Fechas, cantidades y estados dichos como los diría Jenny. Sirve igual en el servidor y en el navegador.
import type { Craft } from '@/domain/estados';
import { addDays, formatDay, today, toLocal, ZONA_HORARIA } from '@/lib/fechas';

export const plural = (n: number, uno: string, muchos: string) => `${n} ${n === 1 ? uno : muchos}`;
export const mayuscula = (t: string) => (t ? t[0]!.toUpperCase() + t.slice(1) : t);

/** En el sitio los oficios van en inglés; en el panel, como los nombra ella. */
export const OFICIO: Record<Craft, string> = { makeup: 'Maquillaje', hair: 'Peinado', brows: 'Cejas' };

const hora = new Intl.DateTimeFormat('es-AR', { timeZone: ZONA_HORARIA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const diaCorto = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'short' });

/** «hoy», «ayer», «mañana» o «3 mar». El año aparece cuando la fecha queda lejos. */
export function diaCercano(dia: string, hoy = today()): string {
  if (dia === hoy) return 'hoy';
  if (dia === addDays(hoy, -1)) return 'ayer';
  if (dia === addDays(hoy, 1)) return 'mañana';
  const corto = diaCorto.format(new Date(`${dia}T00:00:00Z`)).replace('.', '');
  return Math.abs(diasHasta(dia, hoy)) < 300 ? corto : `${corto} ${dia.slice(0, 4)}`;
}
/** «hoy 15:32», «ayer 09:10», «3 mar 18:00». */
export const momento = (d: Date | string) => { const f = new Date(d); return `${diaCercano(toLocal(f).date)} ${hora.format(f)}`; };
/** «sábado 20 de marzo» */
export const diaCompleto = (dia: string) => formatDay(dia).replace(',', '');

/** Días que faltan hasta una fecha. Negativo si ya pasó. */
export const diasHasta = (dia: string, hoy = today()) => Math.round((Date.parse(`${dia}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000);
/** «vence hoy», «vence en 5 días», «venció». */
export function vence(dia: string, hoy = today()): string {
  const n = diasHasta(dia, hoy);
  return n < 0 ? 'venció' : n === 0 ? 'vence hoy' : n === 1 ? 'vence mañana' : `vence en ${n} días`;
}

/** Cómo está un trabajo, un texto o un servicio. */
export type Situacion = 'borrador' | 'publicado' | 'con_cambios' | 'archivado';
export const situacion = (d: { published: unknown; pendingChanges: boolean; archivedAt: Date | string | null }): Situacion =>
  d.archivedAt ? 'archivado' : !d.published ? 'borrador' : d.pendingChanges ? 'con_cambios' : 'publicado';
/** «Publicado» o «Publicada», según de qué se hable. */
export const enGenero = (texto: string, femenino = false) => (femenino ? texto.replace(/(Public|Archiv)ado/g, '$1ada') : texto);
export const SITUACION: Record<Situacion, string> = {
  borrador: 'Borrador: todavía no se ve', publicado: 'Publicado', con_cambios: 'Publicado, con cambios sin publicar', archivado: 'Archivado',
};
