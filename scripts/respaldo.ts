// Copia completa a una carpeta de esta computadora: la base y las fotos.
//
//   npm run respaldo [-- --carpeta=ruta]
//
// Es la copia de una base de esta computadora (DATABASE_URL y UPLOADS_DIR). La del sitio publicado la hace el servidor todas las
// noches: ops/README.md. Tiene datos de clientas: guardala en un disco cifrado y borrala a los 30 días.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { closeDb } from '../src/db/client';
import { dumpAll } from '../src/server/copias';
import { fileStore } from '../src/server/fotos/almacen';

const opcion = process.argv.find((a) => a.startsWith('--carpeta='))?.slice(10);
const carpeta = resolve(opcion ?? join('respaldos', new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')));
try {
  const copia = await dumpAll();
  await mkdir(carpeta, { recursive: true });
  await writeFile(join(carpeta, 'base.json'), JSON.stringify(copia));
  const store = fileStore();
  const archivos = [...(await store.list('privadas')), ...(await store.list('publicas'))].filter((f) => !f.startsWith('privadas/partes/'));
  for (const f of archivos) {
    const datos = await store.read(f);
    if (!datos) continue;
    await mkdir(join(carpeta, 'fotos', dirname(f)), { recursive: true });
    await writeFile(join(carpeta, 'fotos', f), datos);
  }
  console.log(`Copia lista en ${carpeta}`);
  console.log(`${Object.entries(copia.tablas).map(([t, x]) => `${t}: ${x.length}`).join(' · ')} · archivos de fotos: ${archivos.length}`);
} finally { await closeDb(); }
