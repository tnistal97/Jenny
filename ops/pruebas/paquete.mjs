// Lo que comparten las pruebas que corren el paquete tal como va al servidor: extraerlo, ponerle el sharp
// de esta máquina si no es Linux, y arrancarlo.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

export const raiz = resolve(import.meta.dirname, '..', '..');
/** El último paquete que armó scripts/empaquetar.mjs. */
export const ultimoPaquete = () => /^archivo=(.*)$/m.exec(readFileSync(join(raiz, '.next-servidor', 'paquete', 'ultimo.txt'), 'utf8'))[1];

/** Extrae el .tar.gz (formato GNU: nombres largos y enlaces). Devuelve cuántos archivos y enlaces trajo. */
export function extraer(paquete, carpeta) {
  const tar = gunzipSync(readFileSync(paquete));
  const enlaces = [];
  let largo = null;
  let archivos = 0;
  for (let pos = 0; pos + 512 <= tar.length;) {
    const c = tar.subarray(pos, pos + 512);
    if (c.every((b) => b === 0)) break;
    const texto = (desde, n) => c.subarray(desde, desde + n).toString('utf8').replace(/\0.*$/s, '');
    const tamano = parseInt(texto(124, 12), 8);
    const tipo = String.fromCharCode(c[156]);
    const cuerpo = tar.subarray(pos + 512, pos + 512 + tamano);
    pos += 512 + Math.ceil(tamano / 512) * 512;
    if (tipo === 'L') { largo = cuerpo.toString('utf8').replace(/\0.*$/s, ''); continue; }
    const ruta = largo ?? texto(0, 100);
    largo = null;
    if (ruta.startsWith('/') || ruta.split('/').includes('..')) throw new Error(`ruta fuera del paquete: ${ruta}`);
    const destino = join(carpeta, ruta);
    if (tipo === '5') mkdirSync(destino, { recursive: true });
    else if (tipo === '2') enlaces.push([destino, texto(157, 100)]);
    else { mkdirSync(dirname(destino), { recursive: true }); writeFileSync(destino, cuerpo); archivos += 1; }
  }
  for (const [enlace, destino] of enlaces) {
    mkdirSync(dirname(enlace), { recursive: true });
    // En Windows un enlace a carpeta se hace como «unión», que no pide permisos especiales.
    symlinkSync(process.platform === 'win32' ? resolve(dirname(enlace), destino) : destino, enlace, 'junction');
  }
  return { archivos, enlaces: enlaces.length };
}

/** El paquete trae sharp para Linux x64, el del servidor. En otra máquina se suma el suyo SOLO a la copia extraída. */
export function sharpDeEstaMaquina(carpeta) {
  if (process.platform === 'linux' && process.arch === 'x64') return 'se usa el binario de linux-x64 del paquete';
  const local = `sharp-${process.platform}-${process.arch}`;
  for (const nombre of [local, `sharp-libvips-${process.platform}-${process.arch}`]) {
    if (existsSync(join(raiz, 'node_modules', '@img', nombre))) cpSync(join(raiz, 'node_modules', '@img', nombre), join(carpeta, 'node_modules', '@img', nombre), { recursive: true });
  }
  return `para esta prueba se agregó ${local} a la copia extraída (el paquete no cambia)`;
}

/** Arranca la aplicación de la carpeta como lo hace el servicio del servidor (mismo tope de memoria) y junta lo que escribe. */
export function arrancar(carpeta, entorno) {
  const proceso = spawn(process.execPath, ['--max-old-space-size=320', 'server.js'], { cwd: carpeta, env: entorno });
  const servidor = {
    proceso,
    registro: '',
    async apagar() {
      if (proceso.exitCode !== null) return;
      const termino = new Promise((ok) => proceso.once('exit', ok));
      proceso.kill();
      await termino;
    },
  };
  const anotar = (d) => { servidor.registro += d; };
  proceso.stdout.on('data', anotar);
  proceso.stderr.on('data', anotar);
  return servidor;
}

/** Espera a que la ruta responda. En una máquina cargada las primeras conexiones a la base pueden pasar los 5 s: reintenta los 500. */
export async function esperar(url, { segundos = 40 } = {}) {
  const limite = Date.now() + segundos * 1000;
  let ultima;
  while (Date.now() < limite) {
    ultima = await fetch(url, { redirect: 'manual' }).catch(() => undefined);
    if (ultima && ultima.status < 500) return ultima;
    await new Promise((ok) => setTimeout(ok, 500));
  }
  return ultima;
}
