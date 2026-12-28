// Las fotos del panel: subir en partes, preparar los tamaños de a una vista por pedido, permisos y retiro.
//
// Una foto pasa por tres momentos: llegó (hay foto base), está lista (hay vistas) y se puede mostrar (tiene
// descripción y los dos permisos). Si el celular se apaga en el medio, el panel sigue desde donde quedó.
import 'server-only';
import { randomBytes } from 'node:crypto';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { seedUuid } from '@/content/identidad';
import { seedPermission, seedPhotos } from '@/content/semilla';
import { getDb } from '@/db/client';
import { documentPhotos, documents, photos, type PhotoView } from '@/db/schema';
import { AUTHOR_PERMISSIONS, type DocumentKind, PROVISIONAL_MAX_DAYS, SUBJECT_PERMISSIONS } from '@/domain/estados';
import { fail, fromIssues, ok, type Result } from '@/domain/resultado';
import { addDays, isValidDate, today } from '@/lib/fechas';
import { audit, type Actor } from '../auditoria';
import { mediaUrl, refreshSite, sharpOf } from '../sitio';
import { fileStore } from './almacen';
import { type PhotoBlocker, photoBlockers } from './permisos';
import { buildMaster, type Crop, MAX_PART_BYTES, MAX_UPLOAD_BYTES, renderShare, renderThumbnail, renderView } from './procesar';

export type PhotoRow = typeof photos.$inferSelect;
const NO_ESTA = fail('no_encontrada', 'Esa foto ya no existe.');
const MAX_PARTS = Math.ceil(MAX_UPLOAD_BYTES / MAX_PART_BYTES);
const azar = () => randomBytes(9).toString('base64url').replace(/[-_]/g, 'x');

// ───────────────────────── subir ─────────────────────────

const uploadId = z.uuid();
// El día va en el nombre: así se sabe cuáles quedaron de una subida que nunca terminó, sin preguntarle nada a nadie.
const parte = (upload: string, n: number, dia = today()) => `privadas/partes/${dia}.${upload}/${n}`;

/** Guarda una parte. El identificador lo elige el celular: si se corta, vuelve a mandar solo las que faltan. */
export async function storePart(upload: string, index: number, data: Uint8Array): Promise<Result> {
  if (!uploadId.safeParse(upload).success || !Number.isInteger(index) || index < 0 || index >= MAX_PARTS) return fail('validacion', 'No se pudo recibir la foto. Probá elegirla de nuevo.');
  if (data.length === 0 || data.length > MAX_PART_BYTES) return fail('muy_pesada', 'La foto llegó demasiado pesada. Probá elegirla de nuevo.');
  await fileStore().write(parte(upload, index), data);
  return ok(undefined);
}

export interface UploadedPhoto { id: string; notice: string | null; repeated: boolean }

/** Junta las partes y deja la foto base. Una foto que ya estaba no se duplica: devuelve la que hay. */
export async function finishUpload(actor: Actor, upload: string, parts: number): Promise<Result<UploadedPhoto>> {
  if (!uploadId.safeParse(upload).success || !Number.isInteger(parts) || parts < 1 || parts > MAX_PARTS) return fail('validacion', 'No se pudo recibir la foto. Probá elegirla de nuevo.');
  const store = fileStore();
  // Una subida puede cruzar la medianoche: cada parte se busca con la fecha de hoy y con la de ayer.
  const dias = [today(), addDays(today(), -1)];
  const halladas = await Promise.all(Array.from({ length: parts }, async (_, i) => { for (const d of dias) { const nombre = parte(upload, i, d); const datos = await store.read(nombre); if (datos) return { nombre, datos }; } return null; }));
  const nombres = halladas.flatMap((h) => (h ? [h.nombre] : []));
  const trozos = halladas.map((h) => h?.datos);
  if (trozos.some((t) => !t)) return fail('incompleta', 'Se cortó la subida. Tocá «Reintentar».');
  const entera = Buffer.concat(trozos as Uint8Array[]);
  const base = await buildMaster(entera);
  if (!base.ok) { await store.remove(nombres); return base; }
  const { data, width, height, hash, notice } = base.data;
  const db = getDb();
  const [existe] = await db.select({ id: photos.id }).from(photos).where(eq(photos.hash, hash));
  if (existe) { await store.remove(nombres); return ok({ id: existe.id, notice: 'Esa foto ya estaba cargada: usamos la misma.', repeated: true }); }
  const masterFile = `privadas/${azar()}/base.jpg`;
  await store.write(masterFile, data);
  const [fila] = await db.insert(photos).values({ masterFile, hash, width, height }).onConflictDoNothing({ target: photos.hash }).returning({ id: photos.id });
  await store.remove(nombres);
  if (!fila) { // dos subidas de la misma foto a la vez
    await store.remove([masterFile]);
    const [otra] = await db.select({ id: photos.id }).from(photos).where(eq(photos.hash, hash));
    return ok({ id: otra!.id, notice: 'Esa foto ya estaba cargada: usamos la misma.', repeated: true });
  }
  await audit({ actor, action: 'foto.subir', entity: 'photo', entityId: fila.id, detail: { ancho: width, alto: height } });
  return ok({ id: fila.id, notice, repeated: false });
}

/** Borra las partes de subidas que nunca terminaron: son la foto original, con todo lo que traiga adentro. */
export async function removeUnfinishedUploads(): Promise<number> {
  const store = fileStore();
  const ayer = addDays(today(), -1);
  const viejas = (await store.list('privadas/partes')).filter((f) => (f.split('/')[2] ?? '').slice(0, 10) < ayer);
  await store.remove(viejas);
  return viejas.length;
}

/** La red de Netlify deja de tener los archivos de esas fotos. Fuera de un pedido no hay caché que avisar. */
function purge(ids: readonly string[]) {
  for (const id of ids) try { revalidateTag(photoTag(id), { expire: 0 }); } catch { /* una prueba o un comando */ }
}

// ───────────────────────── vistas ─────────────────────────

const fraccion = z.number().min(0).max(1);
export const viewInputSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(40).default('completa'),
  name: z.string().trim().max(60).default(''),
  alt: z.string().trim().max(300).nullable().default(null),
  crop: z.object({ x: fraccion, y: fraccion, width: fraccion.min(0.02), height: fraccion.min(0.02) }).nullable().default(null),
});

const archivosDe = (vistas: PhotoView[]) => vistas.flatMap((v) => v.files.flatMap((f) => [f.avif, f.webp]));

/** Algunas fotos de la carga inicial van recortadas para dejar afuera una marca o un nombre: si se vuelven a preparar, también. */
const recorteDeOrigen = (id: string): Crop | null => seedPhotos().find((f) => seedUuid(f.id) === id)?.views.completa?.crop ?? null;

/** Prepara una vista: la foto entera o un acercamiento. Una por pedido: cada una lleva varios segundos. */
export async function renderPhotoView(actor: Actor, photoId: string, input: unknown): Promise<Result<{ views: string[] }>> {
  const parsed = viewInputSchema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const v = parsed.data;
  if (v.id === 'completa' && v.crop) return fail('validacion', 'La vista completa no lleva recorte.');
  const db = getDb();
  const [foto] = await db.select().from(photos).where(eq(photos.id, photoId));
  if (!foto?.masterFile) return NO_ESTA;
  if (foto.retiredAt) return fail('retirada', 'Esa foto está retirada.');
  const store = fileStore();
  const base = await store.read(foto.masterFile);
  if (!base) return fail('sin_archivo', 'No encontramos el archivo de esa foto. Volvé a subirla.');
  const crop = v.id === 'completa' ? recorteDeOrigen(photoId) : (v.crop as Crop | null);
  const r = await renderView(base, crop);
  const carpeta = `publicas/${azar()}`;
  const files = await Promise.all(r.files.map(async (f) => {
    const nombre = (ext: string) => `${carpeta}/${v.id}-${f.width}.${ext}`;
    await Promise.all([store.write(nombre('avif'), f.avif), store.write(nombre('webp'), f.webp)]);
    return { width: f.width, height: f.height, avif: nombre('avif'), webp: nombre('webp') };
  }));
  let shareFile = foto.shareFile;
  if (v.id === 'completa') {
    shareFile = `${carpeta}/compartir.jpg`;
    await store.write(shareFile, await renderShare(base, { x: foto.focalX, y: foto.focalY }, crop));
  }
  const nueva: PhotoView = { id: v.id, crop, name: v.name || (v.id === 'completa' ? 'Foto entera' : 'Detalle'), alt: v.alt ?? foto.alt ?? '', width: r.width, height: r.height, color: r.color, files };
  // Se vuelve a leer adentro: mientras se preparaba, otra vista pudo haber terminado o la foto pudo retirarse.
  const res = await db.transaction(async (tx) => {
    const [actual] = await tx.select().from(photos).where(eq(photos.id, photoId)).for('update');
    if (!actual || actual.retiredAt) return null;
    const vieja = actual.views.filter((x) => x.id === v.id);
    const views = [...actual.views.filter((x) => x.id !== v.id), nueva].sort((a, b) => Number(b.id === 'completa') - Number(a.id === 'completa'));
    await tx.update(photos).set({ views, shareFile }).where(eq(photos.id, photoId));
    return { views: views.map((x) => x.id), sobran: [...archivosDe(vieja), ...(v.id === 'completa' && actual.shareFile ? [actual.shareFile] : [])] };
  });
  if (!res) { await store.remove([...archivosDe([nueva]), ...(v.id === 'completa' && shareFile ? [shareFile] : [])]); return fail('retirada', 'Esa foto está retirada.'); }
  await store.remove(res.sobran);
  if (res.sobran.length) purge([photoId]);
  await audit({ actor, action: 'foto.preparar', entity: 'photo', entityId: photoId, detail: { vista: v.id } });
  refreshSite('publish');
  return ok({ views: res.views });
}

export async function removeView(actor: Actor, photoId: string, viewId: string): Promise<Result> {
  if (viewId === 'completa') return fail('validacion', 'La foto entera no se puede quitar.');
  const [foto] = await getDb().select().from(photos).where(eq(photos.id, photoId));
  if (!foto) return NO_ESTA;
  await getDb().update(photos).set({ views: foto.views.filter((v) => v.id !== viewId) }).where(eq(photos.id, photoId));
  await fileStore().remove(archivosDe(foto.views.filter((v) => v.id === viewId)));
  purge([photoId]);
  await audit({ actor, action: 'foto.quitar_detalle', entity: 'photo', entityId: photoId, detail: { vista: viewId } });
  refreshSite('publish');
  return ok(undefined);
}

// ───────────────────────── descripción y permisos ─────────────────────────

const corto = (max: number) => z.string().trim().max(max, `Hasta ${max} letras.`).nullable().transform((v) => v || null);
export const photoFieldsSchema = z.object({
  alt: corto(300), focalX: z.number().int().min(0).max(100), focalY: z.number().int().min(0).max(100), faceWidth: z.number().min(0.02).max(1).nullable(),
  subjectPermission: z.enum(SUBJECT_PERMISSIONS), authorPermission: z.enum(AUTHOR_PERMISSIONS), permissionNote: corto(600),
  provisionalUntil: z.string().nullable().transform((v) => v || null).refine((v) => v === null || isValidDate(v), 'Revisá la fecha.')
    .refine((v) => v === null || !isValidDate(v) || v <= addDays(today(), PROVISIONAL_MAX_DAYS), `Hasta ${PROVISIONAL_MAX_DAYS} días: es un plazo para conseguir el permiso, no un permiso.`),
  adsAllowed: z.boolean(), showsMinor: z.boolean(),
  sourceUrl: z.string().trim().max(300).nullable().transform((v) => v || null).refine((v) => v === null || /^https:\/\/[^\s"'<>]+$/.test(v), 'El enlace tiene que empezar con https://'),
}).partial();

export async function updatePhotos(actor: Actor, ids: string[], input: unknown): Promise<Result> {
  const parsed = photoFieldsSchema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const c = parsed.data;
  if (ids.length === 0 || !ids.every((id) => z.uuid().safeParse(id).success)) return NO_ESTA;
  const db = getDb();
  const r = await db.transaction(async (tx): Promise<Result<{ perdieron: string[]; movidas: string[] }>> => {
    const filas = await tx.select().from(photos).where(inArray(photos.id, ids)).for('update');
    if (filas.length !== new Set(ids).size) return NO_ESTA;
    const perdieron: string[] = [], movidas: string[] = [];
    for (const f of filas) {
      const n = { ...f, ...c };
      const constancia = n.subjectPermission === 'autorizada' || n.authorPermission === 'autorizada';
      if (constancia && !n.permissionNote) return fail('validacion', 'Anotá quién dijo que sí, por dónde y cuándo.', { permissionNote: 'Anotá quién dijo que sí, por dónde y cuándo.' });
      // La base también la exige mientras corre el plazo: sin este aviso, borrar la nota terminaba en un error.
      if (n.provisionalUntil && !n.permissionNote) return fail('validacion', 'Se muestra por un plazo: dejá anotado por qué.', { permissionNote: 'Se muestra por un plazo: dejá anotado por qué.' });
      if (n.showsMinor && (n.provisionalUntil || n.subjectPermission === 'no_aparece')) return fail('validacion', 'Si aparece una persona menor de edad, hace falta el permiso escrito de quien la tiene a cargo.', { subjectPermission: 'Hace falta el permiso escrito de quien la tiene a cargo.' });
      const antes = photoBlockers(f).length === 0;
      if (antes && photoBlockers(n).length > 0) perdieron.push(f.id);
      if (f.focalX !== n.focalX || f.focalY !== n.focalY) movidas.push(f.id);
      await tx.update(photos).set({ ...c, ...(c.alt !== undefined ? { views: f.views.map((v) => (v.id === 'completa' ? { ...v, alt: c.alt ?? '' } : v)) } : {}) }).where(eq(photos.id, f.id));
      await audit({ actor, action: c.subjectPermission || c.authorPermission ? 'foto.permiso' : 'foto.editar', entity: 'photo', entityId: f.id, detail: { campos: Object.keys(c), ...(c.subjectPermission ? { aparece: c.subjectPermission } : {}), ...(c.authorPermission ? { autor: c.authorPermission } : {}) } }, tx);
    }
    return ok({ perdieron, movidas });
  });
  if (!r.ok) return r;
  for (const id of r.data.movidas) await redoShare(id).catch((e: Error) => console.error('[fotos] no se rehízo la imagen para compartir:', e.message));
  // Un «no» saca la foto de las páginas y también su dirección: la que ya no se puede mostrar da 404 (ver /media).
  purge(r.data.perdieron);
  refreshSite(r.data.perdieron.length ? 'withdraw' : 'publish');
  return ok(undefined);
}

/**
 * La imagen para compartir se recorta alrededor de la cara: si cambia de lugar, se rehace. Va con otra dirección,
 * porque la anterior puede estar guardada en muchos teléfonos. Si falla, queda la que había.
 */
async function redoShare(id: string) {
  const db = getDb();
  const [f] = await db.select().from(photos).where(eq(photos.id, id));
  if (!f?.masterFile || !f.shareFile || f.retiredAt) return;
  const store = fileStore();
  const base = await store.read(f.masterFile);
  if (!base) return;
  const nueva = `publicas/${azar()}/compartir.jpg`;
  await store.write(nueva, await renderShare(base, { x: f.focalX, y: f.focalY }, f.views.find((v) => v.id === 'completa')?.crop));
  const [puesta] = await db.update(photos).set({ shareFile: nueva }).where(and(eq(photos.id, id), eq(photos.shareFile, f.shareFile), isNull(photos.retiredAt))).returning({ id: photos.id });
  await store.remove([puesta ? f.shareFile : nueva]);
  purge([id]);
}

/**
 * «Retirar ya»: la foto deja de verse en el sitio y sus archivos públicos se borran, así que su dirección da
 * 404. Queda la foto base, privada, por si hay que volver atrás. Devuelve las direcciones para comprobarlo.
 */
export async function retirePhoto(actor: Actor, id: string, reason: string): Promise<Result<{ urls: string[]; old: string[]; documents: string[] }>> {
  if (!z.uuid().safeParse(id).success) return NO_ESTA;
  const db = getDb();
  const [antes] = await db.select().from(photos).where(eq(photos.id, id));
  if (!antes) return NO_ESTA;
  await db.update(photos).set({ retiredAt: new Date(), views: [], shareFile: null }).where(eq(photos.id, id));
  refreshSite('withdraw');
  const archivos = [...archivosDe(antes.views), ...(antes.shareFile ? [antes.shareFile] : [])];
  await fileStore().remove(archivos);
  purge([id]);
  await audit({ actor, action: 'foto.retirar', entity: 'photo', entityId: id, detail: { motivo: reason.trim().slice(0, 200) } });
  const usos = await db.select({ key: documents.key }).from(documentPhotos).innerJoin(documents, eq(documents.id, documentPhotos.documentId)).where(and(eq(documentPhotos.photoId, id), eq(documentPhotos.side, 'published')));
  return ok({ urls: archivos.map(mediaUrl), old: oldAddresses(id), documents: usos.map((u) => u.key) });
}

/**
 * Hasta que se publica con CONTENIDO=base, las fotos de la carga inicial siguen además en su dirección anterior, que es un
 * archivo del despliegue: retirarlas desde el panel no la cierra.
 */
export const staticPhotosOnline = () => process.env.CONTENIDO !== 'base';
const oldAddresses = (id: string) => (staticPhotosOnline() ? seedPhotos().filter((f) => seedUuid(f.id) === id && seedPermission(f.id).antes) : [])
  .flatMap((f) => [f.share, ...Object.values(f.views).flatMap((v) => v.files.flatMap((x) => [x.avif, x.webp]))]).filter((x): x is string => !!x);

/** Vuelve a habilitar una foto retirada. Hay que prepararla de nuevo (renderPhotoView) y revisar sus permisos. */
export async function restorePhoto(actor: Actor, id: string): Promise<Result> {
  const [foto] = await getDb().update(photos).set({ retiredAt: null, provisionalUntil: null }).where(and(eq(photos.id, id), sql`${photos.retiredAt} is not null`)).returning({ id: photos.id });
  if (!foto) return NO_ESTA;
  await audit({ actor, action: 'foto.recuperar', entity: 'photo', entityId: id });
  return ok(undefined);
}

/** Borra la foto y su archivo base. Solo si ningún trabajo la usa, ni en borrador. */
export async function deletePhoto(actor: Actor, id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return NO_ESTA;
  const db = getDb();
  const [uso] = await db.select({ key: documents.key }).from(documentPhotos).innerJoin(documents, eq(documents.id, documentPhotos.documentId)).where(eq(documentPhotos.photoId, id)).limit(1);
  if (uso) return fail('en_uso', 'Todavía está en un trabajo o en una página. Sacala de ahí primero.');
  const [foto] = await db.delete(photos).where(eq(photos.id, id)).returning();
  if (!foto) return NO_ESTA;
  await fileStore().remove([...archivosDe(foto.views), ...(foto.shareFile ? [foto.shareFile] : []), ...(foto.masterFile ? [foto.masterFile] : [])]);
  purge([id]);
  await audit({ actor, action: 'foto.borrar', entity: 'photo', entityId: id });
  return ok(undefined);
}

// ───────────────────────── leer ─────────────────────────

/** Etiqueta con la que la red de Netlify guarda los archivos de una foto. */
export const photoTag = (id: string) => `foto-${id}`;

export interface PanelPhoto {
  id: string; alt: string | null; width: number | null; height: number | null; focal: { x: number; y: number };
  /** Qué parte del ancho de la foto ocupa la cara. Nulo: nadie la marcó todavía. */
  faceWidth: number | null;
  /** Miniatura y vistas, listas para dibujar. */
  thumb: string | null; color: string;
  views: Array<{ id: string; name: string; alt: string; width: number; height: number; crop: Crop | null; sharp: number; src: string; /** El tamaño más chico, para las tiras de encuadres. */ mini: string }>;
  subjectPermission: PhotoRow['subjectPermission']; authorPermission: PhotoRow['authorPermission']; permissionNote: string | null; provisionalUntil: string | null;
  adsAllowed: boolean; showsMinor: boolean; sourceUrl: string | null; retired: boolean; createdAt: Date;
  /** Se guarda el original: una retirada se puede reconocer y volver a preparar. */
  original: boolean;
  /** Qué le falta para poder mostrarse. */
  blockers: PhotoBlocker[];
  usedIn: Array<{ kind: DocumentKind; key: string; published: boolean }>;
}
function paraPanel(f: PhotoRow, usos: PanelPhoto['usedIn'], hoy: string): PanelPhoto {
  const entera = f.views.find((v) => v.id === 'completa');
  return {
    id: f.id, alt: f.alt, width: f.width, height: f.height, focal: { x: f.focalX, y: f.focalY }, faceWidth: f.faceWidth, thumb: entera ? mediaUrl(entera.files[0]!.webp) : null, color: entera?.color ?? '#d8d8d4',
    views: f.views.map((v) => ({ id: v.id, name: v.name, alt: v.alt, width: v.width, height: v.height, crop: v.crop, sharp: sharpOf(v), src: mediaUrl((v.files.find((x) => x.width >= 800) ?? v.files.at(-1)!).webp), mini: mediaUrl(v.files[0]!.webp) })),
    subjectPermission: f.subjectPermission, authorPermission: f.authorPermission, permissionNote: f.permissionNote, provisionalUntil: f.provisionalUntil,
    adsAllowed: f.adsAllowed, showsMinor: f.showsMinor, sourceUrl: f.sourceUrl, retired: f.retiredAt !== null, createdAt: f.createdAt, original: f.masterFile !== null, blockers: photoBlockers(f, hoy), usedIn: usos,
  };
}
export async function listPhotos(options: { ids?: string[]; retired?: boolean } = {}): Promise<PanelPhoto[]> {
  if (options.ids?.length === 0) return [];
  const db = getDb();
  const filas = await db.select().from(photos)
    .where(options.ids ? inArray(photos.id, options.ids) : options.retired ? sql`${photos.retiredAt} is not null` : isNull(photos.retiredAt)).orderBy(desc(photos.createdAt));
  if (filas.length === 0) return [];
  const usos = await db.select({ photoId: documentPhotos.photoId, kind: documents.kind, key: documents.key, side: documentPhotos.side })
    .from(documentPhotos).innerJoin(documents, eq(documents.id, documentPhotos.documentId)).where(inArray(documentPhotos.photoId, filas.map((f) => f.id)));
  const porFoto = new Map<string, PanelPhoto['usedIn']>();
  for (const u of usos) {
    const lista = porFoto.get(u.photoId) ?? porFoto.set(u.photoId, []).get(u.photoId)!;
    const ya = lista.find((x) => x.kind === u.kind && x.key === u.key);
    if (ya) ya.published ||= u.side === 'published'; else lista.push({ kind: u.kind, key: u.key, published: u.side === 'published' });
  }
  const hoy = today();
  return filas.map((f) => paraPanel(f, porFoto.get(f.id) ?? [], hoy));
}
/** Una foto, chica, desde el original: para reconocer en el panel una que ya no tiene archivos públicos. */
export async function thumbnailOf(id: string): Promise<Buffer | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [f] = await getDb().select({ original: photos.masterFile }).from(photos).where(eq(photos.id, id));
  const base = f?.original ? await fileStore().read(f.original) : null;
  return base ? renderThumbnail(base) : null;
}
export const getPhoto = async (id: string) => (z.uuid().safeParse(id).success ? ((await listPhotos({ ids: [id] }))[0] ?? null) : null);

/**
 * De qué foto es un archivo público y si hoy la puede ver cualquiera. La regla es la misma vista de la base que arma las
 * páginas: con un «no», con el plazo vencido o sin permiso, la dirección no abre.
 */
export async function photoOfFile(file: string): Promise<{ id: string; showable: boolean } | null> {
  const [fila] = await getDb().select({ id: photos.id, showable: sql<boolean>`${photos.id} in (select p.id from publishable_photos p)` }).from(photos).where(and(isNull(photos.retiredAt), sql`(${photos.shareFile} = ${file} or ${photos.views}::text like ${`%"${file.replace(/[\\%_]/g, (c) => `\\${c}`)}"%`})`)).limit(1);
  return fila ?? null;
}

/** Las que se mostraban por un plazo que ya venció. La limpieza diaria las saca también de la red. */
export async function purgeExpired(): Promise<number> {
  const vencidas = await getDb().select({ id: photos.id }).from(photos).where(and(isNull(photos.retiredAt), sql`${photos.provisionalUntil} between ${addDays(today(), -8)} and ${addDays(today(), -1)}`));
  purge(vencidas.map((f) => f.id));
  return vencidas.length;
}
