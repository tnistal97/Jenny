// Crea la base de cada archivo de pruebas a partir de la plantilla y la borra al terminar.
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, inject } from 'vitest';
import { closeDb } from '@/db/client';

const nombre = `jenny_test_${randomBytes(6).toString('hex')}`;

async function comoAdmin(sql: string) {
  const c = new pg.Client({ connectionString: inject('adminUrl') });
  await c.connect();
  try {
    // Copiar la plantilla exige que nadie más la esté copiando en ese instante.
    await c.query('select pg_advisory_lock(918202)');
    await c.query(sql);
  } finally {
    await c.end();
  }
}

process.env.APP_SECRET ??= 'secreto-solo-para-pruebas-automaticas-0000';
process.env.APP_ENV = 'local';
process.env.SITE_URL = 'http://localhost:3400';
// Abrir conexiones en Windows es lento: con tres alcanza para probar lo que pasa a la vez.
process.env.DATABASE_POOL_MAX ??= '3';

beforeAll(async () => {
  await comoAdmin(`create database ${nombre} template ${inject('plantilla')}`);
  const url = new URL(inject('adminUrl'));
  url.pathname = `/${nombre}`;
  process.env.DATABASE_URL = url.toString();
});

afterAll(async () => {
  await closeDb();
  await comoAdmin(`drop database if exists ${nombre} with (force)`);
});
