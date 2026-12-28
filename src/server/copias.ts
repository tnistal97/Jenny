// Copia completa de la base y su restauración. La usan scripts/respaldo.ts y scripts/restaurar.ts. Lleva datos de
// clientas: nunca sale por el panel ni se guarda en el repositorio.
import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '@/db/client';

/** En orden de dependencia. Quedan afuera las sesiones, las invitaciones, los límites y lo que la base calcula sola. */
export const TABLAS = ['admin_users', 'photos', 'documents', 'document_versions', 'redirects', 'inquiries', 'inquiry_events', 'bookings', 'time_blocks', 'site_events', 'push_subscriptions', 'audit_log'] as const;
export interface Dump { formato: 'jenny-rojas/completa'; version: 1; fecha: string; migraciones: number; tablas: Record<(typeof TABLAS)[number], Array<Record<string, unknown>>> }

const migraciones = async () => Number((await getDb().execute<{ n: string }>(sql`select count(*) as n from drizzle.__drizzle_migrations`)).rows[0]?.n ?? 0);

export async function dumpAll(): Promise<Dump> {
  const n = await migraciones();
  return getDb().transaction(async (tx) => {
    const tablas = {} as Dump['tablas'];
    // to_jsonb conserva fechas e importes tal cual: volver a cargarlos no los redondea ni los corre de zona.
    for (const t of TABLAS) tablas[t] = (await tx.execute<{ fila: Record<string, unknown> }>(sql`select to_jsonb(t) as fila from ${sql.identifier(t)} t`)).rows.map((r) => r.fila);
    return { formato: 'jenny-rojas/completa', version: 1, fecha: new Date().toISOString(), migraciones: n, tablas } satisfies Dump;
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' });
}

/** Carga una copia en una base vacía y ya migrada. Todo o nada. */
export async function restoreAll(dump: Dump): Promise<Record<string, number>> {
  if (dump.formato !== 'jenny-rojas/completa') throw new Error('Ese archivo no es una copia completa de este sitio.');
  if (dump.migraciones > (await migraciones())) throw new Error('La copia es de una versión más nueva de la base. Aplicá primero las migraciones.');
  return getDb().transaction(async (tx) => {
    for (const t of TABLAS) {
      const [{ hay } = { hay: false }] = (await tx.execute<{ hay: boolean }>(sql`select exists (select 1 from ${sql.identifier(t)}) as hay`)).rows;
      if (hay) throw new Error(`La base no está vacía (${t}). Se restaura solo en una base nueva.`);
    }
    // Lo publicado se guarda como estaba, sin volver a controlarlo ni sumar versiones. Lo que ve el público lo
    // sigue decidiendo la vista de fotos: una foto sin permiso no reaparece por restaurar.
    await tx.execute(sql`alter table documents disable trigger documents_after_save`);
    const cuenta: Record<string, number> = {};
    for (const t of TABLAS) {
      const filas = dump.tablas[t] ?? [];
      for (let i = 0; i < filas.length; i += 200) await tx.execute(sql`insert into ${sql.identifier(t)} select * from jsonb_populate_recordset(null::${sql.identifier(t)}, ${JSON.stringify(filas.slice(i, i + 200))}::jsonb)`);
      cuenta[t] = filas.length;
    }
    await tx.execute(sql`alter table documents enable trigger documents_after_save`);
    await tx.execute(sql`insert into document_photos (document_id, photo_id, side)
      select distinct r.id, (r.v #>> '{}')::uuid, r.side from (
        select id, jsonb_path_query(draft, 'strict $.**.photoId') as v, 'draft' as side from documents
        union all select id, jsonb_path_query(published, 'strict $.**.photoId'), 'published' from documents) r
      where jsonb_typeof(r.v) = 'string'`);
    for (const t of ['document_versions', 'site_events', 'audit_log']) await tx.execute(sql`select setval(pg_get_serial_sequence(${t}, 'id'), greatest((select max(id) from ${sql.identifier(t)}), 1))`);
    return cuenta;
  });
}
