// GET /api/salud/ · dice si la aplicación y la base responden. No cuenta nada de adentro.
import { sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { hasDatabase } from '@/server/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const base = hasDatabase() ? await Promise.race([getDb().execute(sql`select 1`).then(() => true, () => false), new Promise<boolean>((r) => { setTimeout(() => r(false), 8_000).unref(); })]) : null;
  return Response.json({ ok: base !== false, base: base === null ? 'sin configurar' : base ? 'responde' : 'no responde' }, { status: base === false ? 503 : 200, headers: { 'cache-control': 'no-store' } });
}
