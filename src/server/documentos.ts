// El contenido que edita Jenny: borradores, publicación, versiones y orden. Un documento tiene lo que se está
// escribiendo (`draft`) y lo que ve el público (`published`); nada de lo que se guarda sale al sitio hasta
// que se publica. Las formas y lo que falta para publicar están en src/domain/contenido.ts.
import 'server-only';
import { and, asc, desc, eq, inArray, isNull, max, sql } from 'drizzle-orm';
import { type Executor, getDb } from '@/db/client';
import { documents, documentVersions, redirects } from '@/db/schema';
import { CONTENT, type ContentOf, linkProblems, missingPageFields, type Page, pathOf, publishProblems, retarget } from '@/domain/contenido';
import type { DocumentKind } from '@/domain/estados';
import { PAGES, type PageKey } from '@/domain/paginas';
import { fail, fromIssues, ok, type Failure, type Result } from '@/domain/resultado';
import { audit, type Actor } from './auditoria';
import { refreshSite } from './sitio';
import { onlyWith, photoIssues, showable } from './fotos/permisos';

type Row = typeof documents.$inferSelect;
export interface DocumentView<K extends DocumentKind = DocumentKind> {
  id: string; kind: K; key: string; position: number;
  draft: ContentOf<K>;
  published: ContentOf<K> | null;
  publishedAt: Date | null; archivedAt: Date | null; updatedAt: Date; revision: number;
  /** Hay algo escrito que todavía no se ve en el sitio. */
  pendingChanges: boolean;
}

/** Cuántas versiones publicadas se conservan por documento. */
const VERSIONS_KEPT = 20;
const NO_ESTA = fail('no_encontrado', 'Eso ya no existe. Actualizá la página.');
const CAMBIO_AFUERA = fail('conflicto', 'Esto se modificó desde otro dispositivo mientras lo editabas. Actualizá la página para ver la última versión.');

/**
 * En una página o un servicio la foto acompaña a los textos. Si le falta el permiso, se publica sin ella y el borrador la
 * conserva: un permiso pendiente no puede impedir corregir una palabra. En un trabajo la foto es el contenido, y ahí sí frena.
 */
const PUBLICA_SIN_FOTO: ReadonlySet<DocumentKind> = new Set<DocumentKind>(['pagina', 'servicio']);

/** Compara sin importar el orden de las claves: jsonb no lo conserva. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const [ka, kb] = [Object.keys(a), Object.keys(b)];
  return ka.length === kb.length && ka.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** Lo que saldría al sitio si se publicara ahora. Que una página espere el permiso de su foto no es un cambio sin publicar. */
async function toViews<K extends DocumentKind>(rows: Row[], tx: Executor = getDb()): Promise<DocumentView<K>[]> {
  const libres = await showable(rows.filter((r) => PUBLICA_SIN_FOTO.has(r.kind)).map((r) => r.draft), tx);
  return rows.map((row) => {
    const kind = row.kind as K;
    const leer = (v: Record<string, unknown>) => CONTENT[kind].schema.parse(v) as ContentOf<K>;
    const draft = leer(row.draft);
    const published = row.published ? leer(row.published) : null;
    const saldria = PUBLICA_SIN_FOTO.has(kind) ? onlyWith(draft, libres) : draft;
    return { id: row.id, kind, key: row.key, position: row.position, draft, published, publishedAt: row.publishedAt, archivedAt: row.archivedAt, updatedAt: row.updatedAt, revision: row.revision, pendingChanges: !same(saldria, published) };
  });
}
const toView = async <K extends DocumentKind>(row: Row, tx: Executor = getDb()) => (await toViews<K>([row], tx))[0]!;

const find = async (id: string, tx: Executor = getDb()) => (await tx.select().from(documents).where(eq(documents.id, id)))[0];
const unique = (error: unknown) => (error as { cause?: { constraint?: string } }).cause?.constraint === 'documents_clave_unica';

/** Si ya se hizo la carga inicial. */
export const hasDocuments = async () => (await getDb().select({ id: documents.id }).from(documents).limit(1)).length > 0;

export async function listDocuments<K extends DocumentKind>(kind: K, options: { archived?: boolean } = {}): Promise<DocumentView<K>[]> {
  const rows = await getDb().select().from(documents)
    .where(and(eq(documents.kind, kind), options.archived ? sql`${documents.archivedAt} is not null` : isNull(documents.archivedAt)))
    .orderBy(asc(documents.position), asc(documents.createdAt));
  return toViews<K>(rows);
}

export async function getDocument<K extends DocumentKind>(kind: K, key: string): Promise<DocumentView<K> | null> {
  const [row] = await getDb().select().from(documents).where(and(eq(documents.kind, kind), eq(documents.key, key)));
  return row ? toView<K>(row) : null;
}
export async function getDocumentById<K extends DocumentKind>(kind: K, id: string): Promise<DocumentView<K> | null> {
  const row = /^[0-9a-f-]{36}$/.test(id) ? await find(id) : undefined;
  return row && row.kind === kind ? toView<K>(row) : null;
}

/** Crea un borrador. Si la dirección ya existe, le suma un número: `lila-luz-de-estudio-2`. */
export async function createDocument<K extends DocumentKind>(actor: Actor | null, kind: K, input: { key: string; draft: unknown }): Promise<Result<DocumentView<K>>> {
  const parsed = CONTENT[kind].schema.safeParse(input.draft);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const base = slugify(input.key) || kind;
  const db = getDb();
  for (let n = 1; n <= 50; n++) {
    const key = n === 1 ? base : `${base.slice(0, 74)}-${n}`;
    const [fila] = await db.select({ ultima: max(documents.position) }).from(documents).where(eq(documents.kind, kind));
    const [row] = await db.insert(documents).values({ kind, key, position: (fila?.ultima ?? 0) + 10, draft: parsed.data as Record<string, unknown> }).onConflictDoNothing().returning();
    if (!row) continue;
    await audit({ actor, action: `${kind}.crear`, entity: 'document', entityId: row.id, detail: { key } });
    return ok(await toView<K>(row));
  }
  return fail('repetida', 'Ya hay demasiados con ese nombre. Probá con otro.');
}

/**
 * Guarda el borrador. `revision` es la que vio quien edita: si alguien guardó en el medio, no se pisa.
 * Los errores de forma se devuelven por campo; lo que falta para publicar no frena.
 */
export async function saveDraft<K extends DocumentKind>(actor: Actor, id: string, kind: K, input: unknown, revision?: number): Promise<Result<DocumentView<K>>> {
  const parsed = CONTENT[kind].schema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  return getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(documents).where(and(eq(documents.id, id), eq(documents.kind, kind))).for('update');
    if (!row) return NO_ESTA;
    if (revision !== undefined && row.revision !== revision) return CAMBIO_AFUERA;
    if (same(row.draft, parsed.data)) return ok(await toView<K>(row, tx));
    const [nueva] = await tx.update(documents).set({ draft: parsed.data as Record<string, unknown>, revision: row.revision + 1 }).where(eq(documents.id, id)).returning();
    await audit({ actor, action: `${kind}.guardar`, entity: 'document', entityId: id }, tx);
    return ok(await toView<K>(nueva!, tx));
  });
}

/** Lo que falta para publicar un borrador, dicho para Jenny. Vacío: está listo. */
export async function missingToPublish(kind: DocumentKind, draft: unknown, tx: Executor = getDb(), key = ''): Promise<string[]> {
  const datos = CONTENT[kind].schema.parse(draft) as ContentOf<typeof kind>;
  const pagina = kind === 'pagina' && key in PAGES ? missingPageFields(key as PageKey, datos as Page) : [];
  if (kind === 'pagina' && key in PAGES && PAGES[key as PageKey].fields.some((f) => f.links)) {
    const hay = new Set((await tx.select({ key: documents.key }).from(documents).where(and(eq(documents.kind, 'proyecto'), isNull(documents.archivedAt)))).map((d) => d.key));
    pagina.push(...linkProblems(key as PageKey, datos as Page, (k) => hay.has(k)));
  }
  return [...pagina, ...publishProblems(kind, datos), ...(PUBLICA_SIN_FOTO.has(kind) ? [] : await photoIssues(datos, tx))];
}

/**
 * Publica uno o varios borradores tal como están guardados: todos o ninguno. Rechaza si falta algo, y dice
 * qué. La versión la guarda la base (drizzle/0001).
 */
export async function publishDocuments(actor: Actor | null, ids: string[]): Promise<Result<{ published: string[] }>> {
  try {
    const r = await getDb().transaction(async (tx): Promise<Result<{ published: string[] }>> => {
      const rows = await tx.select().from(documents).where(inArray(documents.id, ids)).orderBy(asc(documents.id)).for('update');
      if (rows.length !== new Set(ids).size) return NO_ESTA;
      const fields: Record<string, string> = {};
      for (const row of rows) {
        const faltan = await missingToPublish(row.kind, row.draft, tx, row.key);
        if (faltan.length) fields[row.id] = faltan.join(' ');
      }
      const problemas = Object.values(fields);
      if (problemas.length) return fail('incompleto', problemas.length === 1 ? problemas[0]! : 'Hay cambios a los que les falta algo para publicarse.', fields);
      const ahora = new Date();
      for (const row of rows) {
        const draft = CONTENT[row.kind].schema.parse(row.draft) as Record<string, unknown>;
        const published = PUBLICA_SIN_FOTO.has(row.kind) ? onlyWith(draft, await showable(draft, tx)) : draft;
        await tx.update(documents).set({ draft, published, publishedAt: ahora, publishedBy: actor?.userId ?? null, archivedAt: null, revision: row.revision + 1 }).where(eq(documents.id, row.id));
        await tx.delete(documentVersions).where(inArray(documentVersions.id, tx.select({ id: documentVersions.id }).from(documentVersions).where(eq(documentVersions.documentId, row.id)).orderBy(desc(documentVersions.id)).offset(VERSIONS_KEPT)));
        await audit({ actor, action: `${row.kind}.publicar`, entity: 'document', entityId: row.id, detail: { key: row.key } }, tx);
      }
      return ok({ published: rows.map((r) => r.id) });
    });
    if (r.ok) refreshSite('publish');
    return r;
  } catch (error) {
    if ((error as { cause?: { constraint?: string } }).cause?.constraint === 'documents_fotos_publicables') return fail('incompleto', 'Hay una foto que perdió su permiso mientras publicabas. Revisá las fotos.');
    throw error;
  }
}

/** Lo saca del sitio en el momento y conserva el borrador. */
export async function unpublishDocument(actor: Actor, id: string): Promise<Result> {
  const [row] = await getDb().update(documents).set({ published: null, publishedAt: null, revision: sql`${documents.revision} + 1` }).where(eq(documents.id, id)).returning();
  if (!row) return NO_ESTA;
  await audit({ actor, action: `${row.kind}.despublicar`, entity: 'document', entityId: id, detail: { key: row.key } });
  refreshSite('withdraw');
  return ok(undefined);
}

/** Vuelve el borrador a lo que está publicado. */
export async function discardDraft(actor: Actor, id: string): Promise<Result> {
  const row = await find(id);
  if (!row) return NO_ESTA;
  if (!row.published) return fail('sin_publicar', 'Todavía no hay una versión publicada a la que volver.');
  await getDb().update(documents).set({ draft: row.published, revision: row.revision + 1 }).where(eq(documents.id, id));
  await audit({ actor, action: `${row.kind}.descartar`, entity: 'document', entityId: id });
  return ok(undefined);
}

export async function listVersions(id: string): Promise<Array<{ id: number; createdAt: Date; current: boolean }>> {
  const row = await find(id);
  if (!row) return [];
  const rows = await getDb().select().from(documentVersions).where(eq(documentVersions.documentId, id)).orderBy(desc(documentVersions.id));
  return rows.map((v) => ({ id: v.id, createdAt: v.createdAt, current: same(v.data, row.published) }));
}

/** Trae una versión anterior al borrador. No cambia el sitio hasta que se publique. */
export async function restoreVersion(actor: Actor, id: string, versionId: number): Promise<Result> {
  const [version] = await getDb().select().from(documentVersions).where(and(eq(documentVersions.documentId, id), eq(documentVersions.id, versionId)));
  if (!version) return NO_ESTA;
  const [row] = await getDb().update(documents).set({ draft: version.data, revision: sql`${documents.revision} + 1` }).where(eq(documents.id, id)).returning();
  await audit({ actor, action: `${row!.kind}.restaurar`, entity: 'document', entityId: id, detail: { version: versionId } });
  return ok(undefined);
}

export async function setArchived(actor: Actor, id: string, archived: boolean): Promise<Result> {
  const [row] = await getDb().update(documents)
    .set({ ...(archived ? { archivedAt: new Date(), published: null, publishedAt: null } : { archivedAt: null }), revision: sql`${documents.revision} + 1` })
    .where(eq(documents.id, id)).returning();
  if (!row) return NO_ESTA;
  await audit({ actor, action: `${row.kind}.${archived ? 'archivar' : 'recuperar'}`, entity: 'document', entityId: id, detail: { key: row.key } });
  refreshSite('withdraw');
  return ok(undefined);
}

/** Guarda el orden de una lista. Se aplica en el momento: ordenar no es escribir. */
export async function reorderDocuments(actor: Actor, kind: DocumentKind, ids: string[]): Promise<Result> {
  const db = getDb();
  const actuales = await db.select({ id: documents.id }).from(documents).where(and(eq(documents.kind, kind), isNull(documents.archivedAt)));
  if (new Set(ids).size !== ids.length || ids.length !== actuales.length || !actuales.every((a) => ids.includes(a.id))) {
    return fail('conflicto', 'La lista cambió mientras la ordenabas. Actualizá la página y volvé a intentar.');
  }
  await db.transaction(async (tx) => { for (const [i, id] of ids.entries()) await tx.update(documents).set({ position: (i + 1) * 10, updatedAt: sql`${documents.updatedAt}` }).where(eq(documents.id, id)); });
  await audit({ actor, action: `${kind}.ordenar`, detail: { cantidad: ids.length } });
  refreshSite('publish');
  return ok(undefined);
}

/** Cambia la dirección. Si ya estaba publicado, la vieja sigue llevando a la nueva. */
export async function renameKey(actor: Actor, id: string, input: string): Promise<Result<{ key: string }>> {
  const key = slugify(input);
  if (!key) return fail('validacion', 'Escribí una dirección con letras o números.');
  const row = await find(id);
  if (!row) return NO_ESTA;
  if (row.key === key) return ok({ key });
  try {
    await getDb().transaction(async (tx) => {
      await tx.update(documents).set({ key }).where(eq(documents.id, id));
      // Lo que lo nombra en otros documentos sigue llevando al mismo lugar.
      const nombran = await tx.select().from(documents).where(sql`${documents.draft}::text like ${`%${row.key}%`} or ${documents.published}::text like ${`%${row.key}%`}`).for('update');
      for (const d of nombran) {
        const [draft, published] = [retarget(d.draft, row.kind, row.key, key), retarget(d.published, row.kind, row.key, key)];
        if (same(draft, d.draft) && same(published, d.published)) continue;
        await tx.update(documents).set({ draft, published, revision: d.revision + 1, updatedAt: sql`${documents.updatedAt}` }).where(eq(documents.id, d.id));
      }
      const [desde, hacia] = [pathOf(row.kind, row.key), pathOf(row.kind, key)];
      if (row.published && desde && hacia) {
        await tx.delete(redirects).where(eq(redirects.fromPath, hacia));
        await tx.update(redirects).set({ toPath: hacia }).where(eq(redirects.toPath, desde));
        await tx.insert(redirects).values({ fromPath: desde, toPath: hacia }).onConflictDoUpdate({ target: redirects.fromPath, set: { toPath: hacia } });
      }
      await audit({ actor, action: `${row.kind}.renombrar`, entity: 'document', entityId: id, detail: { desde: row.key, hacia: key } }, tx);
    });
  } catch (error) {
    if (unique(error)) return fail('repetida', 'Esa dirección ya la usa otro.') satisfies Failure;
    throw error;
  }
  refreshSite('publish');
  return ok({ key });
}

export const slugify = (texto: string) =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
