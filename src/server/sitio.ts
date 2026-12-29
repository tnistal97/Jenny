// De dónde lee el sitio. Tres fuentes que no se mezclan:
//   sin DATABASE_URL        el contenido semilla del repositorio (vistas previas y primer lanzamiento)
//   con base                solo la base, apenas se hace la carga inicial. Si no responde, falla: una versión vieja no puede revivir una foto
//                           retirada. Las páginas ya armadas se siguen sirviendo y la compilación se corta.
//   vista previa con sesión los borradores
import 'server-only';
import { asc, isNull, sql } from 'drizzle-orm';
import { revalidateTag, unstable_cache } from 'next/cache';
import { draftMode } from 'next/headers';
import { cache } from 'react';
import { seedSite } from '@/content/semilla';
import { getDb } from '@/db/client';
import { documents, type PhotoView, photos } from '@/db/schema';
import { isFullyAllowed } from '@/domain/estados';
import { buildSite, type ImageView, type Site, type SitePhoto, type SourceDocument, UNMARKED_FACE } from '@/domain/sitio';
import { alcance, hasDatabase } from './env';

const TAG = 'sitio';
export const mediaUrl = (file: string) => `/media/${file.replace(/^publicas\//, '')}`;

/** Hasta qué ancho se ve nítida. Las del panel no se miden: dos tercios de su ancho. */
export const sharpOf = (v: PhotoView) => v.sharp ?? Math.round(v.width * 0.66);

interface PhotoRow { id: string; focal_x: number; focal_y: number; face_width: number | null; views: PhotoView[]; share_file: string | null; provisional: boolean }
function toSitePhoto(row: PhotoRow): SitePhoto {
  const views = Object.fromEntries(row.views.map((v): [string, ImageView] => [v.id, {
    name: v.name, alt: v.alt, width: v.width, height: v.height, color: v.color, crop: v.crop, sharp: sharpOf(v),
    files: v.files.map((f) => ({ width: f.width, height: f.height, avif: mediaUrl(f.avif), webp: mediaUrl(f.webp) })),
  }]));
  return { id: row.id, focal: { x: row.focal_x, y: row.focal_y }, face: { x: row.focal_x / 100, y: row.focal_y / 100, width: row.face_width ?? UNMARKED_FACE }, views, share: row.share_file ? mediaUrl(row.share_file) : null, ...(row.provisional ? { provisional: true } : {}) };
}

type Loaded = { documents: SourceDocument[]; photos: SitePhoto[] };

/** Lo publicado y lo que se puede mostrar, en una sola lectura consistente. */
async function loadPublished(): Promise<Loaded> {
  return getDb().transaction(async (tx) => {
    const docs = await tx.select({ id: documents.id, kind: documents.kind, key: documents.key, data: documents.published })
      .from(documents).where(sql`${documents.published} is not null and ${documents.archivedAt} is null`).orderBy(asc(documents.position), asc(documents.createdAt));
    // La vista es la única puerta: una foto sin permisos no se puede leer desde acá.
    const fotos = await tx.execute<PhotoRow & Record<string, unknown>>(sql`select id, focal_x, focal_y, face_width, views, share_file,
      owner_decision is null and not (subject_permission in ('autorizada', 'no_aparece') and author_permission in ('autorizada', 'propia')) as provisional from publishable_photos`);
    return { documents: docs, photos: fotos.rows.map(toSitePhoto) };
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' });
}

/** Los borradores, con todas las fotos que tengan archivo: las que no se pueden mostrar van marcadas. */
async function loadDrafts(): Promise<Loaded> {
  const db = getDb();
  const docs = await db.select({ id: documents.id, kind: documents.kind, key: documents.key, data: documents.draft })
    .from(documents).where(isNull(documents.archivedAt)).orderBy(asc(documents.position), asc(documents.createdAt));
  const publicables = new Set((await db.execute<{ id: string }>(sql`select id from publishable_photos`)).rows.map((r) => r.id));
  const fotos = await db.select().from(photos).where(sql`${photos.views} <> '[]'::jsonb and ${photos.retiredAt} is null`);
  return {
    documents: docs,
    photos: fotos.map((f) => ({ ...toSitePhoto({ id: f.id, focal_x: f.focalX, focal_y: f.focalY, face_width: f.faceWidth, views: f.views, share_file: f.shareFile, provisional: !f.ownerDecision && !isFullyAllowed({ subject: f.subjectPermission, author: f.authorPermission }) }), ...(publicables.has(f.id) ? {} : { blocked: true }) })),
  };
}

// Se rearma dos veces por día aunque nadie publique. Los plazos vencidos los saca antes la tarea diaria (api/tareas/diaria).
const cachedPublished = unstable_cache(loadPublished, ['sitio-publicado'], { tags: [TAG], revalidate: 43_200 });

/**
 * Jenny está mirando los borradores: tiene la vista previa prendida y la sesión abierta. Primero se mira la
 * vista previa, que no vuelve dinámica a la página; la cookie de sesión se lee solo si está prendida.
 */
export const isPreview = cache(async (): Promise<boolean> => {
  if (!hasDatabase() || !(await draftMode()).isEnabled) return false;
  const { getSession } = await import('./auth');
  return (await getSession())?.user.secondFactor === true;
});

// Base recién creada, antes de la carga inicial: todavía no hay nada que retirar, así que vale la semilla.
const armar = (source: Site['source'], { documents: docs, photos: fotos }: Loaded): Site => (docs.length === 0 ? seedSite(alcance()) : buildSite(source, docs, new Map(fotos.map((f) => [f.id, f]))));

/** Lo publicado, sin preguntar por la vista previa: para decidir, al compilar, qué páginas existen. */
export const getPublishedSite = cache(async (): Promise<Site> => (hasDatabase() ? armar('base', await cachedPublished()) : seedSite(alcance())));

/** El contenido del sitio para la visita actual. */
export const getSite = cache(async (): Promise<Site> => ((await isPreview()) ? armar('borrador', await loadDrafts()) : getPublishedSite()));

/**
 * Avisa que algo cambió.
 * - publish: la próxima visita puede ver un instante la versión anterior; a cambio, si la base no responde, el
 *   sitio sigue en pie.
 * - withdraw: lo retirado no se vuelve a servir. Es para permisos: no se muestra ni una vez más.
 */
export function refreshSite(reason: 'publish' | 'withdraw') {
  try {
    revalidateTag(TAG, reason === 'withdraw' ? { expire: 0 } : 'max');
  } catch {
    // Fuera de un pedido (carga inicial, pruebas) no hay caché que avisar.
  }
}
