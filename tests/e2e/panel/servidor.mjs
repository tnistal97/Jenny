// Levanta el panel para las pruebas: una base nueva, una carpeta de fotos vacía y la compilación de producción.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import { generateVAPIDKeys } from 'web-push';
import { BASE_DE_PRUEBA, CLAVES } from './entorno.mjs';

const raiz = resolve(import.meta.dirname, '../../..');
const url = new URL(BASE_DE_PRUEBA);
const nombre = url.pathname.slice(1);
if (!/e2e/.test(nombre)) throw new Error(`Esta base no parece de pruebas: ${nombre}`);
url.pathname = '/postgres';

const admin = new pg.Client({ connectionString: url.toString() });
await admin.connect();
await admin.query(`drop database if exists ${nombre} with (force)`);
await admin.query(`create database ${nombre}`);
await admin.end();

// Claves de avisos nuevas en cada corrida: alcanzan para ver las pantallas, y ningún aviso sale de verdad.
const avisos = generateVAPIDKeys();
const entorno = { ...process.env, ...CLAVES, VAPID_PUBLIC_KEY: avisos.publicKey, VAPID_PRIVATE_KEY: avisos.privateKey };
const correr = (...args) => execFileSync(process.execPath, args, { cwd: raiz, env: entorno, stdio: 'inherit' });
correr('--import', 'tsx', 'scripts/migrate.ts');
rmSync(resolve(raiz, entorno.UPLOADS_DIR), { recursive: true, force: true });
// Lo que Next guardó de otra corrida es de otra base.
rmSync(resolve(raiz, `${entorno.DIST_DIR}/cache/fetch-cache`), { recursive: true, force: true });

const next = resolve(raiz, 'node_modules/next/dist/bin/next');
if (process.env.COMPILAR || !existsSync(resolve(raiz, `${entorno.DIST_DIR}/BUILD_ID`))) correr(next, 'build');
const servidor = spawn(process.execPath, [next, 'start', '--port', process.env.E2E_PORT ?? '3510'], { cwd: raiz, env: entorno, stdio: 'inherit' });
const cerrar = () => { servidor.kill('SIGTERM'); };
for (const señal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(señal, cerrar);
servidor.on('exit', (codigo) => process.exit(codigo ?? 0));
