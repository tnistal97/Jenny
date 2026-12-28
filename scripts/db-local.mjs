// PostgreSQL 16 para desarrollo, sin instalar nada: los binarios vienen con el paquete embedded-postgres.
//   npm run db:local              arranca (puerto 5644, datos en .data/pg-5644) y queda corriendo
//   DB_PORT=5661 npm run db:local para no chocar con otra copia del proyecto
// Al arrancar aplica las migraciones pendientes. Ctrl+C lo detiene.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';

const port = Number(process.env.DB_PORT ?? 5644);
const databaseDir = resolve(import.meta.dirname, '..', '.data', `pg-${port}`);
const nueva = !existsSync(resolve(databaseDir, 'PG_VERSION'));

const server = new EmbeddedPostgres({
  databaseDir, port, user: 'jenny', password: 'jenny', persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: () => {},
  onError: (m) => { if (/FATAL|PANIC/.test(String(m))) console.error(String(m)); },
});

if (nueva) await server.initialise();
await server.start();
if (nueva) await server.createDatabase('jenny');

const url = `postgres://jenny:jenny@127.0.0.1:${port}/jenny`;
const migrar = spawnSync(process.execPath, ['--import', 'tsx', resolve(import.meta.dirname, 'migrate.ts')], {
  stdio: 'inherit', env: { ...process.env, DATABASE_URL: url },
});
if (migrar.status !== 0) { await server.stop(); process.exit(1); }
console.log(`Base lista: ${url}`);

const salir = async () => { await server.stop(); process.exit(0); };
process.on('SIGINT', salir);
process.on('SIGTERM', salir);
setInterval(() => {}, 1 << 30);
