// Aplica las migraciones pendientes de drizzle/. Es seguro correrlo siempre: si no hay nada nuevo, no hace nada.
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Falta DATABASE_URL.');
  process.exit(1);
}
const folder = process.env.MIGRATIONS_DIR ?? resolve(import.meta.dirname, '..', 'drizzle');
const client = new pg.Client({ connectionString: url, application_name: 'jenny-rojas-migraciones' });
await client.connect();
try {
  // Un candado evita que dos arranques migren a la vez.
  await client.query('select pg_advisory_lock(918201)');
  await migrate(drizzle(client, { casing: 'snake_case' }), { migrationsFolder: folder });
  const { rows } = await client.query<{ total: number }>('select count(*)::int as total from drizzle.__drizzle_migrations');
  console.log(`Migraciones al día (${rows[0]?.total}).`);
} finally {
  await client.end();
}
