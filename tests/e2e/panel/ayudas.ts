// Lo que comparten las pruebas del panel: una persona, su código, la base para comprobar y un vigía que falla si
// el navegador frenó algo por la política de seguridad.
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test as base, expect, type Locator, type Page } from '@playwright/test';
import pg from 'pg';
import { BASE_DE_PRUEBA, CLAVES } from './entorno.mjs';

export { expect };
const raiz = resolve(import.meta.dirname, '../../..');
export const CARPETA = resolve(raiz, '.playwright/panel');
export const CAPTURAS = resolve(raiz, '.playwright/capturas');
mkdirSync(CARPETA, { recursive: true });
mkdirSync(CAPTURAS, { recursive: true });

export const CONTRASENA = 'un rulo violeta en marzo';

// ───────────────────────── código de seis cifras (RFC 6238) ─────────────────────────

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** Escrito aparte del servidor a propósito: si los dos coinciden, lo entiende cualquier aplicación. */
export function codigo(clave: string, paso = Math.floor(Date.now() / 30_000)): string {
  const bits = [...clave.replace(/[^A-Z2-7]/g, '')].map((c) => BASE32.indexOf(c).toString(2).padStart(5, '0')).join('');
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(paso));
  const mac = createHmac('sha1', Buffer.from(bits.match(/.{8}/g)!.map((b) => Number.parseInt(b, 2)))).update(contador).digest();
  return String((mac.readUInt32BE(mac.at(-1)! & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

export interface Guardada { clave: string; recuperacion: string[] }
const archivo = (quien: string) => resolve(CARPETA, `${quien}.clave.json`);
export const guardarPersona = (quien: string, g: Guardada) => writeFileSync(archivo(quien), JSON.stringify(g));
export function persona(quien = 'jenny'): Guardada {
  if (!existsSync(archivo(quien))) throw new Error(`Falta ${quien}: corré antes panel-0`);
  return JSON.parse(readFileSync(archivo(quien), 'utf8')) as Guardada;
}

// ───────────────────────── base ─────────────────────────

export async function sql<T = Record<string, unknown>>(texto: string, valores: unknown[] = []): Promise<T[]> {
  const c = new pg.Client({ connectionString: BASE_DE_PRUEBA });
  await c.connect();
  try { return (await c.query(texto, valores)).rows as T[]; } finally { await c.end(); }
}
/**
 * Un código sirve una sola vez y hay cinco intentos cada quince minutos: en una tanda de pruebas no alcanza. Se
 * olvida lo usado, sin tocar cómo se controla.
 */
export async function codigoNuevo(quien = 'jenny'): Promise<string> {
  await sql('delete from rate_limits');
  await sql('update admin_users set totp_last_step = null');
  return codigo(persona(quien).clave);
}
export const invitar = (email: string, nombre: string, ...mas: string[]): string => {
  const salida = execFileSync(process.execPath, ['--import', 'tsx', '--conditions=react-server', 'scripts/admin-invite.ts', `--email=${email}`, `--nombre=${nombre}`, ...mas], { cwd: raiz, env: { ...process.env, ...CLAVES }, encoding: 'utf8' });
  return /https?:\/\/\S+/.exec(salida)![0];
};

// ───────────────────────── recorridos ─────────────────────────

/** Usa una invitación y activa el código. Devuelve lo necesario para volver a entrar. */
export async function estrenar(page: Page, enlace: string, quien: string): Promise<Guardada> {
  await page.goto(enlace);
  await page.getByLabel('Contraseña nueva', { exact: true }).fill(CONTRASENA);
  await page.getByRole('button', { name: 'Guardar y seguir' }).click();
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByText('¿No se abre?').click();
  const clave = (await page.locator('.copiable').innerText()).replace(/\s/g, '');
  await page.getByLabel('Escribí el código').fill(codigo(clave));
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByRole('heading', { name: 'Guardá estos ocho códigos' })).toBeVisible();
  const g = { clave, recuperacion: await page.locator('.codigos li').allInnerTexts() };
  guardarPersona(quien, g);
  await page.getByLabel('Ya los guardé').check();
  await page.getByRole('button', { name: 'Entrar al panel' }).click();
  await expect(page.getByRole('heading', { name: /^Hola/ })).toBeVisible();
  return g;
}
export async function entrar(page: Page, email: string, quien = 'jenny', { yaEsta = false, llegaA = /^Hola/ }: { yaEsta?: boolean; llegaA?: RegExp } = {}) {
  if (!yaEsta) await page.goto('/panel/ingresar/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA);
  const c = await codigoNuevo(quien);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByLabel('Código de seis cifras').fill(c);
  await expect(page.getByRole('heading', { name: llegaA })).toBeVisible();
}
/** Contraseña y código en una hoja que los pide de nuevo. */
export async function identificarse(hoja: Locator, quien = 'jenny') {
  await hoja.getByLabel('Tu contraseña', { exact: true }).fill(CONTRASENA);
  await hoja.getByLabel('Código de seis cifras').fill(await codigoNuevo(quien));
}
export const aviso = (page: Page) => page.locator('.avisos');
export const guardado = (page: Page) => page.locator('.cabecera .guardado');

// ───────────────────────── fotos de prueba ─────────────────────────

/** Fotos distintas en cada corrida, hechas en el momento: nadie real y ningún archivo que cuidar. */
export async function fotos(cuantas: number, lado = 1500): Promise<Array<{ name: string; mimeType: string; buffer: Buffer }>> {
  const { default: sharp } = await import('sharp');
  return Promise.all(Array.from({ length: cuantas }, async (_, i) => {
    const tono = Math.floor(Math.random() * 360);
    // Con el tono solo, cada tanto salían dos iguales, y el panel reconoce una foto que ya tiene.
    const sello = Array.from({ length: 6 }, (_, n) => `<rect x="${n * 3}%" y="96%" width="3%" height="4%" fill="hsl(${Math.floor(Math.random() * 360)} 60% 50%)"/>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado * 1.25}"><rect width="100%" height="100%" fill="hsl(${tono} 22% 78%)"/>${sello}<ellipse cx="50%" cy="38%" rx="22%" ry="21%" fill="hsl(${(tono + 24) % 360} 34% 62%)"/><path d="M0 ${lado * 1.25} Q ${lado / 2} ${lado * 0.62} ${lado} ${lado * 1.25}" fill="hsl(${(tono + 190) % 360} 18% 34%)"/><circle cx="${20 + i * 10}%" cy="8%" r="3%" fill="#fff"/></svg>`;
    return { name: `IMG_${4000 + i}.jpg`, mimeType: 'image/jpeg', buffer: await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer() };
  }));
}

// ───────────────────────── vigía ─────────────────────────

/** Toda prueba falla si el navegador frenó algo por la política de seguridad o si la pantalla tiró un error. */
export const test = base.extend<{ vigia: { permitir: (patron: RegExp) => void } }>({
  // Una persona espera a que la pantalla responda; una prueba, no: escribiría antes de tiempo.
  context: async ({ context }, seguir) => {
    const esperar = (page: Page) => {
      const ir = page.goto.bind(page);
      // Al cerrar una hoja, el panel gasta el paso que ella había sumado al historial: recién después se va a otra pantalla.
      const quieta = () => page.waitForFunction(() => !(history.state as { hoja?: string } | null)?.hoja, undefined, { timeout: 1_000 }).catch(() => {});
      page.goto = async (url, opciones) => { await quieta(); const r = await ir(url, opciones); await page.waitForFunction(() => !location.pathname.startsWith('/panel/') || document.documentElement.dataset.listo !== undefined); return r; };
    };
    context.on('page', esperar);
    await seguir(context);
  },
  vigia: [async ({ context }, use) => {
    const quejas: string[] = [];
    const permitidas: RegExp[] = [];
    const mirar = (page: Page) => {
      page.on('console', (m) => { if (/content security policy|refused to (load|execute|apply|connect|frame)/i.test(m.text())) quejas.push(m.text()); });
      page.on('pageerror', (e) => quejas.push(`Error en la pantalla: ${e.message}`));
    };
    context.pages().forEach(mirar);
    context.on('page', mirar);
    await use({ permitir: (p) => { permitidas.push(p); } });
    expect(quejas.filter((q) => !permitidas.some((p) => p.test(q))), 'la política de seguridad y los errores de la pantalla').toEqual([]);
  }, { auto: true }],
});
