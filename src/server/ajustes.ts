// Los ajustes son documentos como los demás, pero se aplican al guardarse: no tienen borrador que revisar.
import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { documents } from '@/db/schema';
import { SETTINGS, type SettingsKey } from '@/domain/contenido';
import { fromIssues, ok, type Result } from '@/domain/resultado';
import { audit, type Actor } from './auditoria';
import { refreshSite } from './sitio';

export async function saveSettings(actor: Actor, key: SettingsKey, values: unknown): Promise<Result> {
  const parsed = SETTINGS[key].safeParse(values);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const data = { values: parsed.data as Record<string, unknown> };
  const ahora = new Date();
  await getDb().insert(documents).values({ kind: 'ajuste', key, draft: data, published: data, publishedAt: ahora, publishedBy: actor.userId })
    .onConflictDoUpdate({ target: [documents.kind, documents.key], set: { draft: data, published: data, publishedAt: ahora, publishedBy: actor.userId, archivedAt: null, revision: sql`${documents.revision} + 1` } });
  await audit({ actor, action: 'ajuste.guardar', detail: { key } });
  // Apagar un módulo tiene que verse enseguida.
  refreshSite(key === 'modulos' || key === 'contacto' ? 'withdraw' : 'publish');
  return ok(undefined);
}

export async function readSettings(): Promise<Record<string, unknown>> {
  const filas = await getDb().select({ key: documents.key, draft: documents.draft }).from(documents).where(and(eq(documents.kind, 'ajuste')));
  return Object.fromEntries(filas.map((f) => [f.key, (f.draft as { values?: unknown }).values]));
}
