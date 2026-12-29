// Carga inicial: pasa el contenido del repositorio a la base, una sola vez, desde el panel. Copia los archivos
// de cada foto, ya preparados, y crea los documentos. Se puede cortar y seguir: lo que ya
// está no se repite.
import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { count, eq, inArray } from 'drizzle-orm';
import catalogo from '@contenido/fotos/catalogo.json';
import respaldo from '@contenido/fotos/respaldo.json';
import { getDb } from '@/db/client';
import { documents, photos, type PhotoView } from '@/db/schema';
import { seedUuid } from '@/content/identidad';
import { seedDocuments, seedPermission, seedPhotos } from '@/content/semilla';
import { fail, ok, type Result } from '@/domain/resultado';
import { addDays, formatDayShort, isValidDate, today } from '@/lib/fechas';
import { isFullyAllowed, PROVISIONAL_MAX_DAYS } from '@/domain/estados';
import { audit, type Actor } from './auditoria';
import { missingToPublish, publishDocuments } from './documentos';
import { fileStore } from './fotos/almacen';
import { refreshSite } from './sitio';

interface CatalogEntry { id: string; archivo: string; alt?: string; publicacion?: { url?: string | null } | null }
const ficha = (id: string) => (catalogo as unknown as CatalogEntry[]).find((f) => f.id.toLowerCase() === id);
const huella = (archivo: string) => respaldo.find((f) => f.archivo === archivo)?.sha256 ?? null;

/** Lo que dejó preparado `npm run fotos`. Viaja con la aplicación solo mientras falta la carga inicial (next.config.ts). */
const leerPreparado = async (url: string) => new Uint8Array(await readFile(join(/*turbopackIgnore: true*/ process.cwd(), '.fotos', url.split('/').at(-1)!)));

export interface ImportState { done: boolean; photos: Array<{ id: string; label: string; ready: boolean }>; documents: number }
export async function importState(): Promise<ImportState> {
  const db = getDb();
  const semilla = seedPhotos();
  const hay = new Set((await db.select({ id: photos.id }).from(photos).where(inArray(photos.id, semilla.map((f) => seedUuid(f.id))))).map((f) => f.id));
  const [docs] = await db.select({ n: count() }).from(documents);
  return { done: (docs?.n ?? 0) > 0, documents: docs?.n ?? 0, photos: semilla.map((f) => ({ id: f.id, label: f.views.completa?.alt.split(':')[0] ?? f.id, ready: hay.has(seedUuid(f.id)) })) };
}

/**
 * Pasa una foto con lo que ya se sabe de sus permisos: también un «sí» a medias y, sobre todo, un «no». Si falta alguno, entra al
 * panel y no se ve en el sitio hasta tenerlo. `until` es la excepción, solo para las que ya se veían en el sitio anterior: hasta
 * qué día se muestran mientras se consigue por escrito. La elige quien hace la carga, porque es una decisión y no un valor por
 * defecto.
 */
export async function importPhoto(actor: Actor, seedId: string, until: string | null): Promise<Result> {
  const permiso = seedPermission(seedId);
  const completo = isFullyAllowed({ subject: permiso.persona, author: permiso.autor }) && permiso.constancia !== null;
  const conNo = permiso.persona === 'rechazada' || permiso.autor === 'rechazada';
  // El plazo es para lo que ya se veía y nadie objetó.
  const conPlazo = until !== null && !completo && permiso.antes && !conNo && !permiso.decision;
  if (conPlazo && (!isValidDate(until) || until < today() || until > addDays(today(), PROVISIONAL_MAX_DAYS))) return fail('validacion', `Elegí hasta qué día se pueden mostrar mientras conseguís los permisos: hasta ${PROVISIONAL_MAX_DAYS} días.`);
  const foto = seedPhotos().find((f) => f.id === seedId);
  if (!foto) return fail('no_encontrada', 'Esa foto no está en la carga inicial.');
  const db = getDb();
  const id = seedUuid(seedId);
  const [ya] = await db.select({ id: photos.id }).from(photos).where(eq(photos.id, id));
  if (ya) return ok(undefined);
  /** Un «sí» sin constancia no vale: vuelve a quedar pendiente. Un «no» vale siempre. */
  const conConstancia = <T extends string>(v: T) => (v === 'autorizada' && !permiso.constancia ? 'pendiente' as const : v);
  const store = fileStore();
  const carpeta = `publicas/${id.replaceAll('-', '').slice(0, 14)}`;
  const copiar = async (url: string) => { const destino = `${carpeta}/${url.split('/').at(-1)!}`; await store.write(destino, await leerPreparado(url)); return destino; };
  const views: PhotoView[] = [];
  for (const [vista, v] of Object.entries(foto.views)) {
    const files = await Promise.all(v.files.map(async (f) => ({ width: f.width, height: f.height, webp: await copiar(f.webp), avif: await copiar(f.avif ?? f.webp) })));
    views.push({ id: vista, crop: v.crop, sharp: v.sharp, name: v.name, alt: v.alt, width: v.width, height: v.height, color: v.color, files });
  }
  const f = ficha(seedId);
  const original = f ? await readFile(join(/*turbopackIgnore: true*/ process.cwd(), 'contenido/fotos/originales', f.archivo)).catch(() => null) : null;
  const masterFile = `privadas/${id.replaceAll('-', '').slice(0, 14)}/base.jpg`;
  // Sin la foto original igual sirve: las vistas ya están hechas. Solo no se le pueden sumar acercamientos.
  await store.write(masterFile, original ? new Uint8Array(original) : await leerPreparado(foto.views.completa!.files.at(-1)!.webp));
  await db.insert(photos).values({
    id, alt: foto.views.completa?.alt ?? null, focalX: Math.round(foto.focal.x), focalY: Math.round(foto.focal.y), faceWidth: foto.face.width, views, masterFile, shareFile: foto.share ? await copiar(foto.share) : null,
    hash: f ? huella(f.archivo) : null, width: foto.views.completa?.width, height: foto.views.completa?.height, sourceUrl: f?.publicacion?.url ?? null,
    subjectPermission: conConstancia(permiso.persona), authorPermission: conConstancia(permiso.autor), provisionalUntil: conPlazo ? until : null, ownerDecision: conNo ? null : permiso.decision,
    permissionNote: [permiso.constancia, conPlazo && `Ya estaba publicada en la web anterior. Falta la constancia. Se muestra hasta el ${formatDayShort(until)} por decisión de ${actor.name} (${formatDayShort(today())}).`].filter(Boolean).join(' ') || null,
  }).onConflictDoNothing();
  await audit({ actor, action: 'importar.foto', entity: 'photo', entityId: id, detail: { origen: seedId, hasta: conPlazo ? until : null } });
  return ok(undefined);
}

/** Cambia los identificadores de la semilla por los de la base, en cualquier lugar del documento. */
const traducir = (v: unknown): unknown => Array.isArray(v) ? v.map(traducir) : v && typeof v === 'object'
  ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'photoId' && typeof x === 'string' ? seedUuid(x) : traducir(x)])) : v;

/** Crea todos los documentos y publica los que están completos. A los demás les falta algo y quedan en borrador. */
export async function importDocuments(actor: Actor): Promise<Result<{ published: number; drafts: Array<{ key: string; missing: string }> }>> {
  const estado = await importState();
  if (estado.done) return fail('hecha', 'El contenido ya está cargado.');
  if (estado.photos.some((f) => !f.ready)) return fail('faltan_fotos', 'Todavía falta pasar alguna foto.');
  const filas = await getDb().transaction(async (tx) => {
    const orden = new Map<string, number>();
    const valores = seedDocuments().map((d) => {
      const position = (orden.get(d.kind) ?? 0) + 10;
      orden.set(d.kind, position);
      return { kind: d.kind, key: d.key, position, draft: traducir(d.data) as Record<string, unknown> };
    });
    return tx.insert(documents).values(valores).onConflictDoNothing().returning();
  });
  const drafts: Array<{ key: string; missing: string }> = [];
  const listos: string[] = [];
  for (const fila of filas) {
    const faltan = await missingToPublish(fila.kind, fila.draft, undefined, fila.key);
    if (faltan.length) drafts.push({ key: `${fila.kind}/${fila.key}`, missing: faltan.join(' ') }); else listos.push(fila.id);
  }
  const r = await publishDocuments(actor, listos);
  if (!r.ok) return r;
  await audit({ actor, action: 'importar.contenido', detail: { publicados: listos.length, borradores: drafts.length } });
  refreshSite('withdraw');
  return ok({ published: listos.length, drafts });
}
