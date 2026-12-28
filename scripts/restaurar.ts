// Carga una copia en una base nueva, ya migrada y vacía. No pisa nada: si hay algo cargado, no hace nada.
//
//   npm run restaurar -- --carpeta=respaldos/2027-03-01-10-30
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { closeDb } from '../src/db/client';
import { type Dump, restoreAll } from '../src/server/copias';
import { fileStore } from '../src/server/fotos/almacen';

const opcion = process.argv.find((a) => a.startsWith('--carpeta='))?.slice(10);
if (!opcion) { console.error('Decí qué copia: npm run restaurar -- --carpeta=respaldos/AAAA-MM-DD-HH-MM'); process.exit(2); }
const carpeta = resolve(opcion);
try {
  const cuenta = await restoreAll(JSON.parse(await readFile(join(carpeta, 'base.json'), 'utf8')) as Dump);
  const raiz = join(carpeta, 'fotos');
  const archivos = (await readdir(raiz, { recursive: true, withFileTypes: true }).catch(() => [])).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
  for (const a of archivos) await fileStore().write(relative(raiz, a).split(sep).join('/'), new Uint8Array(await readFile(a)));
  console.log(`Restaurado: ${Object.entries(cuenta).map(([t, n]) => `${t} ${n}`).join(' · ')} · archivos de fotos: ${archivos.length}`);
  console.log('Antes de abrir el sitio, rehacé lo que pasó después de la fecha de la copia:');
  console.log('  · Fotos retiradas o con un «no»: vuelven a figurar como estaban.');
  console.log('  · Personas que pidieron que borraras sus datos: volvieron. Hay que borrarlas de nuevo.');
} catch (error) {
  console.error(`No se restauró nada: ${(error as Error).message}`);
  process.exitCode = 1;
} finally { await closeDb(); }
