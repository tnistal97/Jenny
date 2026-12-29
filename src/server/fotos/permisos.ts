// Qué le falta a cada foto para poder mostrarse, dicho para Jenny. La regla que manda está en la base
// (vista publishable_photos): esto la explica antes de chocar con ella.
import 'server-only';
import { inArray } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { photos } from '@/db/schema';
import { photoIdsIn } from '@/domain/contenido';
import { today } from '@/lib/fechas';

type Row = typeof photos.$inferSelect;
export type PhotoBlocker = 'archivo' | 'descripcion' | 'persona' | 'autor' | 'rechazada' | 'retirada' | 'vencida';

export function photoBlockers(row: Row, hoy = today()): PhotoBlocker[] {
  if (row.retiredAt) return ['retirada'];
  if (row.subjectPermission === 'rechazada' || row.authorPermission === 'rechazada') return ['rechazada'];
  const out: PhotoBlocker[] = [];
  if (!row.masterFile || row.views.length === 0) out.push('archivo');
  if (!row.alt) out.push('descripcion');
  const persona = row.subjectPermission === 'autorizada' || row.subjectPermission === 'no_aparece';
  const autor = row.authorPermission === 'autorizada' || row.authorPermission === 'propia';
  if (persona && autor) return out;
  if (row.ownerDecision) return out;
  if (row.provisionalUntil && row.provisionalUntil >= hoy) return out;
  if (row.provisionalUntil) out.push('vencida');
  if (!persona) out.push('persona');
  if (!autor) out.push('autor');
  return out;
}

const MENSAJE: Record<PhotoBlocker, string> = {
  archivo: 'terminar de cargarse',
  descripcion: 'una descripción para quien no puede verla',
  persona: 'el permiso de quien aparece',
  autor: 'el permiso de quien la sacó',
  rechazada: 'otra foto: hay un «no» registrado',
  retirada: 'otra foto: esta la retiraste',
  vencida: 'la constancia, porque se venció el plazo',
};

/** Una frase por foto que no se puede mostrar. */
export async function photoIssues(data: unknown, tx: Executor): Promise<string[]> {
  const ids = [...photoIdsIn(data)].filter((id) => /^[0-9a-f-]{36}$/.test(id));
  if (ids.length === 0) return [];
  const rows = await tx.select().from(photos).where(inArray(photos.id, ids));
  const porId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id, i) => {
    const row = porId.get(id);
    if (!row) return [`La foto ${i + 1} ya no existe.`];
    const b = photoBlockers(row);
    return b.length ? [`A la foto ${i + 1} le falta ${b.map((x) => MENSAJE[x]).join(', y ')}.`] : [];
  });
}

/** De las fotos que nombra un documento, o varios, las que hoy se pueden mostrar. */
export async function showable(data: unknown, tx: Executor): Promise<ReadonlySet<string>> {
  const ids = [...photoIdsIn(data)].filter((id) => /^[0-9a-f-]{36}$/.test(id));
  if (ids.length === 0) return new Set();
  const rows = await tx.select().from(photos).where(inArray(photos.id, ids));
  return new Set(rows.filter((r) => photoBlockers(r).length === 0).map((r) => r.id));
}

/** El mismo documento, solo con esas fotos. */
export function onlyWith<T>(data: T, libres: ReadonlySet<string>): T {
  const limpiar = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(limpiar);
    if (!v || typeof v !== 'object') return v;
    const { photoId } = v as { photoId?: unknown };
    if (typeof photoId === 'string' && !libres.has(photoId)) return null;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, limpiar(x)]));
  };
  return limpiar(data) as T;
}
