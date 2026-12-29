// Dónde se preparan las fotos. En el servidor, cada paso corre en un proceso aparte que termina al entregar el resultado: hacer un
// AVIF pide más de cien MB que un proceso largo no devuelve, y este servicio tiene un tope porque comparte la máquina con otros sitios
// (ops/plantillas/jennymakeup.service). Así también se corta una imagen que no termina, y quien abre un archivo ajeno no tiene a mano
// las claves ni la base. Siempre de a uno: el celular sube una foto mientras se prepara la anterior.
//
// El trabajador es scripts/procesar-foto.mjs, que viaja en el paquete. En una computadora no existe, y se prepara acá mismo.
import 'server-only';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { deserialize } from 'node:v8';
import type { Result } from '@/domain/resultado';
import type { Crop, Master, RenderedView } from './procesar';

type Punto = { x: number; y: number };
export type Pedido = { tarea: 'base' } | { tarea: 'vista'; crop: Crop | null } | { tarea: 'compartir'; focal: Punto; dentro: Crop | null } | { tarea: 'miniatura' };

/** Una foto de 12 megapíxeles lleva unos segundos. La que no terminó en este tiempo está frenando a las demás. */
const LIMITE_MS = 60_000;
/** Todos los tamaños de una vista juntos pesan unos pocos MB. */
const SALIDA_MAXIMA = 64 * 1024 * 1024;

/** Corre un pedido en un proceso nuevo. Si se cae o no termina a tiempo, falla; el proceso nunca queda vivo. */
export function correrAparte<T>(ruta: string, pedido: Pedido, datos: Uint8Array, limite = LIMITE_MS): Promise<T> {
  return new Promise((resolver, rechazar) => {
    const hijo = spawn(process.execPath, ['--max-old-space-size=128', ruta, JSON.stringify(pedido)], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      // Lo indispensable: ni la base ni las claves. SystemRoot lo pide Windows para arrancar.
      env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, MALLOC_ARENA_MAX: '2' } as NodeJS.ProcessEnv,
    });
    const partes: Buffer[] = [];
    let total = 0, detalle = '', motivo = '';
    const cortar = (por: string) => { motivo ||= por; hijo.kill('SIGKILL'); };
    const reloj = setTimeout(() => cortar(`no terminó en ${Math.round(limite / 1000)} s`), limite);
    hijo.stdout.on('data', (parte: Buffer) => { total += parte.length; if (total > SALIDA_MAXIMA) cortar('devolvió demasiado'); else partes.push(parte); });
    hijo.stderr.on('data', (parte: Buffer) => { if (detalle.length < 2000) detalle += parte.toString('utf8'); });
    // Si se cae antes de leer todo el archivo, el aviso útil es el de su salida.
    hijo.stdin.on('error', () => {});
    hijo.on('error', (error) => { clearTimeout(reloj); rechazar(error); });
    hijo.on('close', (codigo, senal) => {
      clearTimeout(reloj);
      if (codigo !== 0 || motivo) { rechazar(new Error(`el proceso de la foto ${motivo || `terminó con ${senal ?? codigo}`}${detalle ? `: ${detalle.trim().slice(0, 500)}` : ''}`)); return; }
      try { resolver(deserialize(Buffer.concat(partes)) as T); } catch (error) { rechazar(error as Error); }
    });
    hijo.stdin.end(datos);
  });
}

let ruta: string | null | undefined;
function trabajador(): string | null {
  if (ruta === undefined) {
    const lugar = join(/* turbopackIgnore: true */ process.cwd(), 'scripts', 'procesar-foto.mjs');
    ruta = existsSync(/* turbopackIgnore: true */ lugar) ? lugar : null;
  }
  return ruta;
}

// El turno vale para todo el proceso, aunque la compilación repita este módulo en más de un archivo.
const global = globalThis as unknown as { __jennyFotos?: Promise<unknown> };

async function enTaller<T>(pedido: Pedido, datos: Uint8Array, aca: (p: typeof import('./procesar')) => Promise<T>): Promise<T> {
  const hacer = async () => {
    const aparte = trabajador();
    if (!aparte) return aca(await import('./procesar'));
    try { return await correrAparte<T>(aparte, pedido, datos); } catch (error) { console.error('[fotos]', (error as Error).message); throw error; }
  };
  const turno = (global.__jennyFotos ?? Promise.resolve()).then(hacer, hacer);
  global.__jennyFotos = turno;
  return turno;
}

export const buildMaster = (datos: Uint8Array) => enTaller<Result<Master>>({ tarea: 'base' }, datos, (p) => p.buildMaster(datos));
export const renderView = (master: Uint8Array, crop: Crop | null) => enTaller<RenderedView>({ tarea: 'vista', crop }, master, (p) => p.renderView(master, crop));
export const renderShare = (master: Uint8Array, focal: Punto, dentro: Crop | null = null) => enTaller<Buffer>({ tarea: 'compartir', focal, dentro }, master, (p) => p.renderShare(master, focal, dentro));
export const renderThumbnail = (master: Uint8Array) => enTaller<Buffer>({ tarea: 'miniatura' }, master, (p) => p.renderThumbnail(master));
