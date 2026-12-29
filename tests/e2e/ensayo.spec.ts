// El sitio RECIÉN INSTALADO, compilado como en producción y detrás de su nginx, usado solo con la pantalla: no toca la base. Lo
// corre ops/pruebas/ensayo-servidor.sh por partes:
//   RECORRIDO=alta INVITACION=https://…   de la invitación a la carga inicial, y una visitante que pide un presupuesto
//   RECORRIDO=trabajo                     un trabajo nuevo con seis fotos grandes, publicado y visto desde afuera
//   RECORRIDO=despues                     después de reiniciar o de restaurar una copia, lo cargado sigue ahí
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import type { Browser, BrowserContextOptions } from '@playwright/test';
import { CELULAR } from '../../playwright.panel.config';
import { addDays, today } from '../../src/lib/fechas';
import { aviso, CARPETA, estrenar, expect, fotos, test } from './panel/ayudas';

const parte = process.env.RECORRIDO;
const SESION = resolve(CARPETA, 'ensayo.json');
const PAGINAS = ['/', '/portfolio/', '/servicios/', '/maquillaje/', '/producciones/', '/sobre-jenny/', '/contacto/', '/privacidad/'];
const TITULO = 'Trabajo del ensayo';
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

test.describe.configure({ mode: 'serial' });

/** Alguien que entra al sitio por primera vez: sin la sesión de Jenny. */
async function visitante(browser: Browser, opciones: BrowserContextOptions = CELULAR) {
  const page = await (await browser.newContext({ ...opciones, storageState: { cookies: [], origins: [] } })).newPage();
  const quejas: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') quejas.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => quejas.push(e.message.slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400) quejas.push(`${r.status()} ${r.url()}`); });
  return { page, quejas };
}

async function seVeDesdeAfuera(browser: Browser) {
  const { page, quejas } = await visitante(browser);
  expect((await page.goto('/portfolio/trabajo-del-ensayo/'))!.status()).toBe(200);
  await expect(page).toHaveTitle(new RegExp(TITULO));
  const foto = page.locator('main img').first();
  await foto.scrollIntoViewIfNeeded();
  await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  expect(await foto.evaluate((i: HTMLImageElement) => new URL(i.currentSrc).pathname)).toMatch(/^\/media\//);
  expect(quejas).toEqual([]);
  await page.context().close();
}

test.describe('alta', () => {
  test.skip(parte !== 'alta');

  test('con la invitación elige su contraseña, activa el código y queda adentro', async ({ page }) => {
    await estrenar(page, process.env.INVITACION!, 'ensayo');
    const sesion = (await page.context().cookies()).find((c) => c.name.endsWith('sesion'));
    expect(sesion).toMatchObject({ name: '__Host-sesion', secure: true, httpOnly: true, path: '/' });
    await page.context().storageState({ path: SESION });
  });

  test.describe('adentro', () => {
    test.use({ storageState: SESION });

    test('pasa el contenido al panel, con las fotos de la primera web', async ({ page }) => {
      test.setTimeout(400_000);
      const tardaron: number[] = [];
      page.on('requestfinished', (r) => { if (r.url().includes('/api/panel/accion/')) tardaron.push(Math.round(r.timing().responseEnd)); });
      await page.goto('/panel/carga/');
      await expect(page.getByRole('heading', { name: 'Las fotos se siguen viendo' })).toBeVisible();
      await page.getByRole('button', { name: 'Pasar todo al panel' }).click();
      await expect(page.getByRole('heading', { name: 'Listo' })).toBeVisible({ timeout: 360_000 });
      console.log(`Cada paso de la carga, en ms: ${tardaron.join(', ')}`);
      await page.getByRole('button', { name: 'Ir al inicio' }).click();
      await expect(page.getByRole('heading', { name: /^Hola/ })).toBeVisible();
    });

    test('una visitante pide un presupuesto, y Jenny lo ve', async ({ page, browser }) => {
      const { page: visita, quejas } = await visitante(browser);
      await visita.goto('/producciones/#pedido');
      const form = visita.locator('form.form-pedido');
      await form.locator('label.opcion', { hasText: /^Editorial$/ }).click();
      await form.locator('label.opcion', { hasText: /^Maquillaje$/ }).click();
      await form.locator('[name=date]').fill(addDays(today(), 24));
      await form.getByLabel('Ubicación').fill('Estudio ficticio');
      await form.getByLabel(/^Tu nombre/).fill('Lucía Ficticia');
      await form.getByLabel(/^Email/).fill('lucia@example.com');
      // Un formulario completado en un instante es de un programa: va aparte, con las sospechosas.
      await visita.waitForTimeout(5_000);
      await form.locator('button[type=submit]').click();
      await expect(visita.locator('.form-listo')).toContainText('Recibimos tu pedido.');
      expect(quejas).toEqual([]);
      await visita.context().close();

      await page.goto('/panel/consultas/');
      await expect(page.getByRole('link', { name: /Lucía Ficticia/ })).toBeVisible();
    });
  });

  for (const [donde, opciones] of [['un celular', CELULAR], ['una computadora', { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 }]] as const) {
    test(`con el contenido en el panel, las páginas se ven bien y con sus fotos en ${donde}`, async ({ browser }) => {
      const { page, quejas } = await visitante(browser, opciones);
      for (const ruta of PAGINAS) {
        expect((await page.goto(ruta))!.status(), ruta).toBe(200);
        await expect(page.locator('h1'), ruta).toHaveCount(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${ruta} se desborda a lo ancho`).toBeLessThanOrEqual(0);
        if (['/', '/portfolio/', '/maquillaje/', '/sobre-jenny/'].includes(ruta)) expect(await page.evaluate(() => [...document.images].map((i) => new URL(i.currentSrc || i.src).pathname)), `${ruta} muestra sus fotos`).toContainEqual(expect.stringMatching(/^\/media\//));
        // Lo que aparece al bajar tiene que haber terminado: a medio aparecer no se puede medir el contraste.
        await page.addStyleTag({ content: '*, ::before, ::after { transition: none !important; animation: none !important } [data-aparece] { opacity: 1 !important; transform: none !important }' });
        await page.evaluate(axe);
        expect(await page.evaluate(async () => (await (window as unknown as { axe: { run(c: Document, o: object): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)), ruta).toEqual([]);
      }
      expect(quejas).toEqual([]);
      await page.context().close();
    });
  }
});

test.describe('trabajo', () => {
  test.skip(parte !== 'trabajo');
  test.use({ storageState: SESION });

  test('publica un trabajo con seis fotos como las de un celular, y se ve desde afuera', async ({ page, browser }) => {
    test.setTimeout(400_000);
    const grupo = (nombre: string | RegExp) => page.getByRole('group', { name: nombre });
    await page.goto('/panel/');
    await page.getByLabel('Nuevo trabajo').setInputFiles(await fotos(6, 3024));
    await expect(page).toHaveURL(/\/panel\/trabajos\/[0-9a-f-]{36}\/$/);
    await page.getByLabel('Título', { exact: true }).fill(TITULO);
    await grupo('¿Qué hiciste vos?').getByText('Maquillaje').click();
    await grupo('¿Qué hay que mirar primero?').getByText('Piel').click();
    await page.getByLabel('Una frase').fill('Imágenes generadas para el ensayo, sin nadie.');
    await grupo('Quien aparece').getByText('Dijo que sí').click();
    await grupo(/^Quien sacó/).getByText('La saqué yo').click();
    await page.getByLabel(/^Quién dijo que sí/).fill('Nadie: son imágenes generadas para el ensayo');
    await expect(page.locator('.avance')).toHaveCount(0, { timeout: 360_000 });
    await expect(page.locator('.grilla-fotos > li')).toHaveCount(6);
    await expect(page.getByRole('button', { name: /para publicar/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();
    await expect(aviso(page)).toContainText('Publicado. Ya se ve en el sitio.');
    await seVeDesdeAfuera(browser);
  });
});

test.describe('después', () => {
  test.skip(parte !== 'despues');
  test.use({ storageState: SESION });

  test('Jenny sigue adentro y está todo lo que cargó', async ({ page, browser }) => {
    await page.goto('/panel/consultas/');
    await expect(page.getByRole('link', { name: /Lucía Ficticia/ })).toBeVisible();
    await page.goto('/panel/trabajos/');
    await expect(page.getByRole('link', { name: new RegExp(TITULO) })).toBeVisible();
    await seVeDesdeAfuera(browser);
  });
});
