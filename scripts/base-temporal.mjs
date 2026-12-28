// PostgreSQL descartable: arranca en una carpeta propia, con una clave al azar y en un puerto libre, y al terminar no queda nada. Lo
// usan el empaquetador (compila con la base conectada, que es como corre) y la prueba del paquete.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';

export const puertoLibre = () => new Promise((ok, mal) => {
  const s = createServer();
  s.once('error', mal).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

/**
 * En Windows lo prende y lo apaga pg_ctl: PostgreSQL se niega a correr con permisos de administrador (una terminal abierta así,
 * las máquinas de GitHub) y pg_ctl los suelta antes de arrancarlo.
 */
async function prenderEnWindows(carpeta, port) {
  const { pg_ctl } = await import('@embedded-postgres/windows-x64');
  const registro = join(carpeta, 'registro.txt');
  const ctl = (...orden) => spawnSync(pg_ctl, [...orden, '-D', carpeta, '-w', '-t', '60'], { stdio: 'ignore', windowsHide: true }).status === 0;
  const apagar = () => { if (existsSync(join(carpeta, 'postmaster.pid'))) ctl('stop', '-m', 'fast'); };
  // Si el programa se corta, la base no puede quedar prendida.
  process.once('exit', apagar);
  if (!ctl('start', '-l', registro, '-o', `-p ${port} -c listen_addresses=127.0.0.1 -c fsync=off`)) throw new Error(`La base temporal no arrancó.\n${existsSync(registro) ? readFileSync(registro, 'utf8') : ''}`);
  return async () => { apagar(); process.off('exit', apagar); };
}

/** Corre `hacer(url, clave)` con una base vacía. Las migraciones las aplica quien la usa. */
export async function conBaseTemporal(carpeta, hacer) {
  // Windows tarda en soltar los archivos: si no se pueden borrar, se borran la próxima vez.
  const borrar = () => { try { rmSync(carpeta, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch { /* queda para la próxima */ } };
  const clave = randomBytes(16).toString('hex');
  const port = await puertoLibre();
  borrar();
  const base = new EmbeddedPostgres({
    databaseDir: carpeta, port, user: 'jenny', password: clave, persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'], postgresFlags: ['-c', 'fsync=off'], onLog: () => {}, onError: () => {},
  });
  await base.initialise();
  let apagar = () => base.stop();
  if (process.platform === 'win32') apagar = await prenderEnWindows(carpeta, port); else await base.start();
  const url = `postgres://jenny:${clave}@127.0.0.1:${port}`;
  try {
    const c = new pg.Client({ connectionString: `${url}/postgres` });
    await c.connect();
    try { await c.query('create database temporal'); } finally { await c.end(); }
    return await hacer(`${url}/temporal`, clave);
  } finally {
    await apagar();
    borrar();
  }
}
