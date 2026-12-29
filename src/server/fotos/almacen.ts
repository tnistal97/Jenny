// Dónde viven los archivos de las fotos que se suben desde el panel: una carpeta fuera de la aplicación (UPLOADS_DIR), que
// sigue ahí cuando se publica una versión nueva.
//
//   publicas/…   variantes que se sirven por /media. El nombre incluye una huella y una carpeta al azar:
//                no cambia nunca de contenido y no se puede adivinar.
//   privadas/…   la foto base de la que salen las variantes. No tiene dirección pública.
import 'server-only';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';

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
// archivos se leen y le suma el repositorio entero al paquete.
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

let almacen: FileStore | undefined;
export const fileStore = () => (almacen ??= carpeta());
/** Para las pruebas: volver a leer UPLOADS_DIR. */
export const resetFileStore = () => { almacen = undefined; };
