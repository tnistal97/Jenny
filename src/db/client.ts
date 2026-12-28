import { DrizzleQueryError } from 'drizzle-orm/errors';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { PgPreparedQuery } from 'drizzle-orm/pg-core';
import pg from 'pg';
import * as schema from './schema';

export type Db = NodePgDatabase<typeof schema>;
/** La base o una transacción: los servicios aceptan cualquiera de las dos. */
export type Executor = Db | Parameters<Parameters<Db['transaction']>[0]>[0];

// Cuando una consulta falla, la librería escribe sus datos en el mensaje (un nombre, un teléfono) y Next lo copia en el
// registro del servidor. Queda lo que sirve para arreglarla: el código del error y la regla que la frenó.
// La versión de drizzle-orm está fija, y una prueba comprueba que esto siga andando.
type Ejecutar = (this: unknown, consulta: string, datos: unknown[], hacer: () => Promise<unknown>) => Promise<unknown>;
const prototipo = PgPreparedQuery.prototype as unknown as { queryWithCache: Ejecutar & { sinDatos?: true } };
if (!prototipo.queryWithCache.sinDatos) {
  const original = prototipo.queryWithCache;
  const limpia: Ejecutar & { sinDatos?: true } = async function (consulta, datos, hacer) {
    try { return await original.call(this, consulta, datos, hacer); } catch (error) {
      if (!(error instanceof DrizzleQueryError)) throw error;
      const { code, constraint, table } = (error.cause ?? {}) as { code?: string; constraint?: string; table?: string };
      throw Object.assign(new Error(`La base no pudo con una consulta${code ? ` (${[code, constraint].filter(Boolean).join(', ')})` : ''}`), { name: 'ErrorDeBase', cause: { code, constraint, table } });
    }
  };
  limpia.sinDatos = true;
  prototipo.queryWithCache = limpia;
}

// Una sola instancia por proceso, también con la recarga en caliente de desarrollo.
const globalStore = globalThis as unknown as { __jennyDb?: { pool: pg.Pool; db: Db } };

export function getDb(): Db {
  if (!globalStore.__jennyDb) {
    const url = process.env.DATABASE_URL ?? '';
    const pool = new pg.Pool({
      connectionString: url,
      // En funciones, cada copia de la aplicación abre las suyas: pocas por copia y se sueltan enseguida.
      max: Number(process.env.DATABASE_POOL_MAX ?? 3),
      idleTimeoutMillis: process.env.PLATAFORMA === 'netlify' ? 5_000 : 60_000,
      // Una base gestionada puede tardar unos segundos en despertarse.
      connectionTimeoutMillis: 15_000,
      // La conexión agrupada de Neon no acepta este parámetro: ahí se fija una vez en la base (docs/tecnica).
      ...(/-pooler\./.test(url) ? {} : { statement_timeout: 15_000 }),
      application_name: 'jenny-rojas',
    });
    // Una conexión ociosa que se corta no tiene que tirar abajo el proceso.
    pool.on('error', (error) => console.error('[db] conexión ociosa cortada:', error.message));
    globalStore.__jennyDb = { pool, db: drizzle(pool, { schema, casing: 'snake_case' }) };
  }
  return globalStore.__jennyDb.db;
}

export async function closeDb() {
  await globalStore.__jennyDb?.pool.end();
  globalStore.__jennyDb = undefined;
}
