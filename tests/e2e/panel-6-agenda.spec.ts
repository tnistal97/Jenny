import { CELULAR, SESION } from '../../playwright.panel.config';
import { addDays, addMonths, monthOf, today } from '../../src/lib/fechas';
import { aviso, expect, guardado, sql, test } from './panel/ayudas';

const mes = addMonths(monthOf(today()), 2);
const dia = (n: number) => `${mes}-${String(n).padStart(2, '0')}`;

test('la agenda: tentativos que se pisan, confirmados que no, y días sin lugar', async ({ page }) => {
  await page.goto('/panel/mas/ajustes/modulos/');
  if (!(await page.getByLabel('Agenda', { exact: true }).isChecked())) { await page.getByLabel('Agenda', { exact: true }).check(); await expect(guardado(page)).toHaveText('Guardado'); }

  const anotar = async (nombre: string, n: number, desde: string, hasta: string) => {
    await page.goto(`/panel/agenda/nuevo/?dia=${dia(n)}`);
    await expect(page.getByLabel('Fecha')).toHaveValue(dia(n));
    await page.getByLabel('Nombre').fill(nombre);
    await page.getByLabel('Desde').fill(desde);
    await page.getByLabel('Hasta').fill(hasta);
    await page.getByRole('button', { name: 'Guardar' }).click();
  };
  await anotar('Lookbook Ficticio', 10, '09:00', '18:00');
  await expect(aviso(page)).toContainText('Guardado en la agenda.');
  await anotar('Civil Ficticio', 10, '10:00', '12:00');
  await expect(aviso(page)).toContainText('Ojo: a esa hora también está Lookbook Ficticio.');
  await expect(page).toHaveURL(new RegExp(`mes=${mes}`));
  await expect(page.locator(`#dia-${dia(10)} .filas > li`)).toHaveCount(2);

  // Confirmar los dos no: la base no lo deja, y lo dice.
  await page.getByRole('link', { name: /Lookbook Ficticio/ }).click();
  await page.getByText('Confirmada', { exact: true }).click();
  await expect(aviso(page)).toContainText('Ahora está «Confirmada».');
  await page.getByRole('link', { name: 'Agenda', exact: true }).click();
  await page.getByRole('link', { name: /Civil Ficticio/ }).click();
  await page.getByText('Confirmada', { exact: true }).click();
  await expect(page.getByText('Ya tenés otro trabajo confirmado en ese horario.')).toBeVisible();
  await expect(page.getByLabel('Tentativa')).toBeChecked();

  await page.goto(`/panel/agenda/?mes=${mes}`);
  await page.getByRole('button', { name: 'Marcar días sin lugar' }).click();
  await page.getByRole('dialog').getByLabel('Desde').fill(dia(20));
  await page.getByRole('dialog').getByLabel('Hasta (opcional)').fill(dia(22));
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar' }).click();
  await expect(aviso(page)).toContainText('Anotado como no disponible.');
  await expect(page.locator('.calendario a[data-estado="bloqueado"]')).toHaveCount(3);
  await page.getByRole('button', { name: 'Sacar' }).click();
  await expect(page.locator('.calendario a[data-estado="bloqueado"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator('.calendario a[data-estado="bloqueado"]')).toHaveCount(3);
});

test('una fiesta que termina de madrugada es del día en que empieza', async ({ page }) => {
  await page.goto(`/panel/agenda/nuevo/?dia=${dia(15)}`);
  await page.getByLabel('Nombre').fill('Fiesta Ficticia');
  await page.getByLabel('Desde').fill('21:00');
  await page.getByLabel('Hasta').fill('02:00');
  await expect(page.getByText('Termina al día siguiente.')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator(`#dia-${dia(15)}`)).toContainText('21:00 a 02:00 del día siguiente');
  await expect(page.locator(`#dia-${addDays(dia(15), 1)}`)).toHaveCount(0);
});

test('apagada no se ve ni responde, y no borra nada', async ({ page }) => {
  await page.goto('/panel/mas/ajustes/modulos/');
  await page.getByLabel('Agenda', { exact: true }).uncheck();
  await expect(guardado(page)).toHaveText('Guardado');
  await page.goto('/panel/agenda/');
  await expect(page.getByText('Está apagada.')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Fiesta Ficticia');
  await page.goto('/panel/mas/');
  await expect(page.getByRole('link', { name: /^Agenda/ })).toHaveCount(0);
  expect((await sql<{ n: number }>("select count(*)::int as n from bookings where title like '%Fictici%'"))[0]!.n).toBeGreaterThanOrEqual(3);
});

test('los avisos explican qué hace falta en cada caso', async ({ page, browser }) => {
  // Este navegador de pruebas no deja mandar notificaciones: es lo mismo que haberlas bloqueado.
  await page.goto('/panel/mas/avisos/');
  await expect(page.getByText('Los avisos están bloqueados en este teléfono.')).toBeVisible();
  // En el iPhone, desde Safari, primero hay que agregar el panel a la pantalla de inicio.
  const iphone = await browser.newContext({ ...CELULAR, storageState: SESION, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1' });
  const safari = await iphone.newPage();
  await safari.goto('/panel/mas/avisos/');
  await expect(safari.getByText('Primero agregá el panel a la pantalla de inicio.')).toBeVisible();
  await expect(safari.getByRole('button', { name: 'Prender los avisos' })).toHaveCount(0);
  await iphone.close();
  const r = await page.request.get('/panel/avisos.js');
  expect(r.status()).toBe(200);
  expect(await r.text()).not.toMatch(/caches\.|addEventListener\('fetch'/);
  const m = await page.request.get('/panel/manifest.webmanifest');
  const manifiesto = (await m.json()) as { scope: string; start_url: string; display: string; icons: Array<{ src: string }> };
  expect(manifiesto).toMatchObject({ scope: '/panel/', start_url: '/panel/', display: 'standalone' });
  for (const i of manifiesto.icons) expect((await page.request.get(i.src)).headers()['content-type']).toBe('image/png');
});
