// Dónde viven los archivos de las fotos que se suben desde el panel. Dos lugares posibles, con las mismas
// operaciones: Netlify Blobs cuando corre en Netlify, y una carpeta en un servidor propio o en desarrollo.
//
//   publicas/…   variantes que se sirven por /media. El nombre incluye una huella y una carpeta al azar:
//                no cambia nunca de contenido y no se puede adivinar.
//   privadas/…   la foto base de la que salen las variantes. No tiene dirección pública.
import 'server-only';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { isProduction, onNetlify } from '@/server/env';

export interface FileStore {
  read(file: string): Promise<Uint8Array<ArrayBuffer> | null>;
  write(file: string, data: Uint8Array): Promise<void>;
  remove(files: string[]): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

const NOMBRE = /^(publicas|privadas)(\/[A-Za-z0-9][A-Za-z0-9._-]*){1,3}$/;
function comprobar(file: string) {
  if (!NOMBRE.test(file)) throw new Error(`Nombre de archivo no permitido: ${file.slice(0, 80)}`);
  return file;
}
/** Solo nombres simples y conocidos: sin "..", sin barras escondidas, sin archivos ocultos. */
export const isPublicFile = (file: string) => NOMBRE.test(file) && file.startsWith('publicas/');

// `turbopackIgnore`: la carpeta se conoce recién al correr. Sin esa marca, la compilación no puede saber qué
// archivos se leen y le suma el repositorio entero a cada función.
function carpeta(): FileStore {
  const raiz = resolve(/*turbopackIgnore: true*/ process.env.UPLOADS_DIR ?? '.uploads');
  const ruta = (file: string) => {
    const r = resolve(/*turbopackIgnore: true*/ raiz, comprobar(file));
    if (!r.startsWith(raiz + sep)) throw new Error('Ruta fuera de la carpeta de fotos');
    return r;
  };
  return {
    read: async (file) => readFile(/*turbopackIgnore: true*/ ruta(file)).then((b) => new Uint8Array(b)).catch((e: NodeJS.ErrnoException) => { if (e.code === 'ENOENT') return null; throw e; }),
    async write(file, data) {
      const destino = ruta(file);
      await mkdir(dirname(destino), { recursive: true });
      // Primero con otro nombre: si se corta a la mitad, nadie llega a ver un archivo incompleto.
      const paso = `${destino}.${process.pid}.paso`;
      await writeFile(paso, data);
      await rename(paso, destino);
    },
    async remove(files) { await Promise.all(files.map((f) => rm(ruta(f), { force: true }))); },
    async list(prefix) {
      const entradas = await readdir(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ raiz, prefix), { recursive: true, withFileTypes: true }).catch(() => []);
      return entradas.filter((e) => e.isFile()).map((e) => relative(raiz, join(e.parentPath, e.name)).split(sep).join('/')).filter((f) => NOMBRE.test(f));
    },
  };
}

function blobs(): FileStore {
  // Se importa recién acá: fuera de Netlify no hace falta. Producción y vistas previas comparten la cuenta de
  // Blobs: con otro nombre, una prueba no puede tocar las fotos reales.
  const name = isProduction() || process.env.NETLIFY_AUTH_TOKEN ? 'fotos' : 'fotos-pruebas';
  // Desde una computadora (copias de seguridad) hacen falta el sitio y un permiso; dentro de Netlify, no.
  const { NETLIFY_SITE_ID: siteID, NETLIFY_AUTH_TOKEN: token } = process.env;
  const store = import('@netlify/blobs').then(({ getStore }) => getStore({ name, consistency: 'strong', ...(siteID && token ? { siteID, token } : {}) }));
  return {
    async read(file) {
      const data = (await (await store).get(comprobar(file), { type: 'arrayBuffer' })) as ArrayBuffer | null;
      return data ? new Uint8Array(data) : null;
    },
    async write(file, data) { await (await store).set(comprobar(file), new Uint8Array(data).buffer as ArrayBuffer); },
    async remove(files) { const s = await store; await Promise.all(files.map((f) => s.delete(comprobar(f)))); },
    async list(prefix) { return (await (await store).list({ prefix: `${prefix}/` })).blobs.map((b) => b.key); },
  };
}

let almacen: FileStore | undefined;
export const fileStore = () => (almacen ??= onNetlify() || process.env.NETLIFY_AUTH_TOKEN ? blobs() : carpeta());
/** Para las pruebas: volver a leer UPLOADS_DIR. */
export const resetFileStore = () => { almacen = undefined; };
