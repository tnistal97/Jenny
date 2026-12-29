// Los ajustes son documentos como los demás, pero se aplican al guardarse: no tienen borrador que revisar.
import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { documents } from '@/db/schema';
import { SETTINGS, type SettingsKey } from '@/domain/contenido';
import { fromIssues, ok, type Result } from '@/domain/resultado';
import { audit, type Actor } from './auditoria';
import { refreshSite } from './sitio';

/**
 * El contacto y la medición quedan en el registro con antes y después: son datos que el sitio publica, y si un día
 * aparece uno ajeno hay que poder saber cuál había, cuándo cambió y quién lo cambió. De los demás ajustes, solo la clave.
 */
function cambiosComerciales(key: SettingsKey, antes: Record<string, unknown>, despues: Record<string, unknown>) {
  if (key !== 'contacto' && key !== 'medicion') return {};
  const campos = [...new Set([...Object.keys(antes), ...Object.keys(despues)])].filter((c) => JSON.stringify(antes[c] ?? null) !== JSON.stringify(despues[c] ?? null));
  return campos.length ? { cambios: Object.fromEntries(campos.map((c) => [c, { antes: antes[c] ?? null, despues: despues[c] ?? null }])) } : {};
}

export async function saveSettings(actor: Actor, key: SettingsKey, values: unknown): Promise<Result> {
  const parsed = SETTINGS[key].safeParse(values);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const data = { values: parsed.data as Record<string, unknown> };
  const ahora = new Date();
  await getDb().transaction(async (tx) => {
    // De a uno por ajuste: cada guardado se compara con lo que dejó el anterior.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`ajuste:${key}`}))`);
    const [fila] = await tx.select({ draft: documents.draft }).from(documents).where(and(eq(documents.kind, 'ajuste'), eq(documents.key, key)));
    const antes = ((fila?.draft as { values?: unknown } | undefined)?.values ?? {}) as Record<string, unknown>;
    await tx.insert(documents).values({ kind: 'ajuste', key, draft: data, published: data, publishedAt: ahora, publishedBy: actor.userId })
      .onConflictDoUpdate({ target: [documents.kind, documents.key], set: { draft: data, published: data, publishedAt: ahora, publishedBy: actor.userId, archivedAt: null, revision: sql`${documents.revision} + 1` } });
    await audit({ actor, action: 'ajuste.guardar', detail: { key, ...cambiosComerciales(key, antes, data.values) } }, tx);
  });
  // Apagar un módulo tiene que verse enseguida.
  refreshSite(key === 'modulos' || key === 'contacto' ? 'withdraw' : 'publish');
  return ok(undefined);
}

export async function readSettings(): Promise<Record<string, unknown>> {
  const filas = await getDb().select({ key: documents.key, draft: documents.draft }).from(documents).where(and(eq(documents.kind, 'ajuste')));
  return Object.fromEntries(filas.map((f) => [f.key, (f.draft as { values?: unknown }).values]));
}
