// PostgreSQL descartable para las pruebas de integración. Con TEST_DATABASE_URL (por ejemplo en CI)
// usa ese servidor en lugar de levantar uno propio.
import { mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    adminUrl: string;
    plantilla: string;
  }
}

const puertoLibre = () =>
  new Promise<number>((ok, mal) => {
    const s = createServer();
    s.once('error', mal);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => ok(port));
    });
  });

export default async function setup(project: TestProject) {
  let adminUrl = process.env.TEST_DATABASE_URL ?? '';
  let detener = async () => {};
  if (!adminUrl) {
    const dir = mkdtempSync(join(tmpdir(), 'jenny-pg-'));
    const port = await puertoLibre();
    const server = new EmbeddedPostgres({
      databaseDir: join(dir, 'datos'), port, user: 'jenny', password: 'jenny', persistent: true,
      initdbFlags: ['--encoding=UTF8', '--locale=C'],
      // Base descartable: sin esperar al disco las pruebas corren varias veces más rápido.
      postgresFlags: ['-c', 'fsync=off', '-c', 'synchronous_commit=off', '-c', 'full_page_writes=off'],
      onLog: () => {}, onError: () => {},
    });
    await server.initialise();
    await server.start();
    adminUrl = `postgres://jenny:jenny@127.0.0.1:${port}/postgres`;
    detener = async () => {
      await server.stop();
      // En Windows, PostgreSQL tarda un instante en soltar los archivos. Si no se puede borrar, queda en la carpeta temporal.
      await rm(dir, { recursive: true, force: true, maxRetries: 15, retryDelay: 200 }).catch(() => {});
    };
  }

  const plantilla = `jenny_plantilla_${process.pid}`;
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`drop database if exists ${plantilla}`);
  await admin.query(`create database ${plantilla}`);
  const url = new URL(adminUrl);
  url.pathname = `/${plantilla}`;
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  await migrate(drizzle(client, { casing: 'snake_case' }), { migrationsFolder: resolve(import.meta.dirname, '../../drizzle') });
  await client.end();

  project.provide('adminUrl', adminUrl);
  project.provide('plantilla', plantilla);
  return async () => {
    await admin.query(`drop database if exists ${plantilla} with (force)`).catch(() => {});
    await admin.end();
    await detener();
  };
}
