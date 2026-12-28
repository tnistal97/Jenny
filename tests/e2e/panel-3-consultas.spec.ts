// De la consulta que llega por el sitio al trabajo confirmado.
import type { APIRequestContext, BrowserContext, Page } from '@playwright/test';
import { aviso, expect, identificarse, sql, test } from './panel/ayudas';
import { addDays, today } from '../../src/lib/fechas';

/** Lo que manda el formulario del sitio. */
async function llega(request: APIRequestContext, baseURL: string, datos: object) {
  const r = await request.post('/api/consultas/', { headers: { origin: baseURL }, data: { startedAt: Date.now() - 30_000, page: '/producciones/', ...datos } });
  expect(await r.json()).toMatchObject({ ok: true });
}
const produccion = { kind: 'produccion', type: 'editorial', services: ['makeup', 'brows'], date: addDays(today(), 24), location: 'Estudio en Palermo', people: '3', duration: 'jornada', name: 'Lucía Ficticia', company: 'Estudio Ejemplo', email: 'lucia@example.com', phone: '11 15 2233-4455', detail: 'Dos looks por modelo.' };
/** WhatsApp no se abre de verdad: se guarda a dónde iba. */
async function whatsapp(context: BrowserContext) {
  const abiertos: string[] = [];
  await context.route('https://wa.me/**', (ruta) => { abiertos.push(decodeURIComponent(ruta.request().url())); return ruta.fulfill({ contentType: 'text/html', body: '<title>WhatsApp</title>' }); });
  return abiertos;
}
const abrir = async (page: Page, nombre: string) => { await page.goto('/panel/consultas/'); await page.getByRole('link', { name: new RegExp(nombre) }).first().click(); await expect(page.getByRole('heading', { name: nombre })).toBeVisible(); };

test('llega, se responde y se presupuesta', async ({ page, request, context, baseURL }) => {
  const abiertos = await whatsapp(context);
  await llega(request, baseURL!, produccion);
  await page.goto('/panel/');
  await expect(page.getByRole('heading', { name: 'Una consulta nueva' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Panel' }).getByRole('link', { name: /^Consultas\s*, 1 nueva$/ })).toBeVisible();
  await page.getByRole('link', { name: /Lucía Ficticia/ }).click();
  await expect(page.getByText('Editorial · llegó hoy')).toBeVisible();
  await expect(page.getByText('Maquillaje y cejas')).toBeVisible();

  await page.getByRole('link', { name: 'Responder por WhatsApp' }).click();
  await expect.poll(() => abiertos.length).toBe(1);
  expect(abiertos[0]).toContain('https://wa.me/5491122334455?text=¡Hola, Lucía! Soy Jenny. Vi tu consulta para el');
  await expect(aviso(page)).toContainText('Ahora está en «En conversación».');
  await expect(page.getByLabel('En qué está')).toHaveValue('contactada');

  await page.getByRole('button', { name: 'Armar presupuesto' }).click();
  const hoja = page.getByRole('dialog', { name: 'Presupuesto' });
  // Sin importe no hay mensaje: avisa en lugar de abrir un chat vacío.
  await hoja.getByText('Mandarlo por WhatsApp').click();
  await expect(hoja.getByText('Falta el importe. Por ejemplo: 80.000.')).toBeVisible();
  await hoja.getByLabel('Importe').fill('180.000');
  await hoja.getByLabel('Qué incluye').fill('Dos looks por modelo y retoques');
  // Tocó afuera sin querer: lo escrito sigue ahí.
  await page.mouse.click(195, 12);
  await expect(hoja).toHaveCount(0);
  await page.getByRole('button', { name: 'Armar presupuesto' }).click();
  await expect(hoja.getByLabel('Importe')).toHaveValue('180.000');
  await expect(hoja.locator('.mensaje')).toHaveText(/^¡Hola, Lucía! Te paso el valor para el .+: \$ 180\.000\. Incluye: Dos looks por modelo y retoques\. Vale hasta el .+\. Si te sirve, avisame y te guardo la fecha\.$/);
  await hoja.getByText('Mandarlo por WhatsApp').click();
  await expect.poll(() => abiertos.length).toBe(2);
  expect(abiertos[1]).toContain('$ 180.000');
  await expect(aviso(page)).toContainText('Quedó en «Presupuestada».');
  expect(await sql('select status, quote_amount::float as monto, quote_currency from inquiries')).toEqual([{ status: 'presupuestada', monto: 180000, quote_currency: 'ARS' }]);
  await expect(page.locator('.historia li')).toHaveCount(3);
});

test('confirmar con la agenda prendida anota el trabajo, y avisa si se pisa antes de escribirle a nadie', async ({ page, request, context, baseURL }) => {
  const abiertos = await whatsapp(context);
  await page.goto('/panel/mas/ajustes/modulos/');
  await page.getByLabel('Agenda', { exact: true }).check();
  await expect(page.locator('.cabecera .guardado')).toHaveText('Guardado');

  await abrir(page, 'Lucía Ficticia');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  let hoja = page.getByRole('dialog', { name: 'Confirmar el trabajo' });
  await hoja.getByLabel('Desde').fill('08:00');
  await hoja.getByLabel('Hasta').fill('18:00');
  await hoja.getByRole('button', { name: 'Confirmar' }).click();
  hoja = page.getByRole('dialog', { name: 'Confirmada' });
  await expect(hoja.locator('.mensaje')).toContainText('Quedó confirmado para el');
  await expect(hoja.locator('.mensaje')).toContainText('a las 08:00, en Estudio en Palermo');
  const ics = await page.request.get((await hoja.getByRole('link', { name: 'Sumarlo al calendario del iPhone' }).getAttribute('href'))!);
  expect(ics.headers()['content-type']).toContain('text/calendar');
  expect(await ics.text()).toContain('SUMMARY:Lucía Ficticia · Estudio Ejemplo · Editorial');
  await hoja.getByRole('link', { name: 'Avisarle por WhatsApp' }).click();
  await expect.poll(() => abiertos.length).toBe(1);

  await llega(request, baseURL!, { ...produccion, name: 'Otra Ficticia', company: '', phone: '11 3344 5566', email: '' });
  await abrir(page, 'Otra Ficticia');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  hoja = page.getByRole('dialog', { name: 'Confirmar el trabajo' });
  await hoja.getByLabel('Desde').fill('17:00');
  await hoja.getByLabel('Hasta').fill('20:00');
  await hoja.getByRole('button', { name: 'Confirmar' }).click();
  await expect(hoja).toContainText('Ya tenés otro trabajo confirmado en ese horario.');
  expect(await sql("select status from inquiries where contact_name = 'Otra Ficticia'")).toEqual([{ status: 'nueva' }]);
  expect(abiertos).toHaveLength(1);
});

test('cargar una a mano: con pegar el mensaje alcanza', async ({ page }) => {
  await page.goto('/panel/consultas/');
  await page.getByRole('link', { name: 'Cargar una' }).click();
  await page.getByLabel('El mensaje').fill('[27/12 15:32] Mili Demo: Hola! hacés cejas? sería para el 20 de marzo. Mi número es 11 4455-6677');
  await expect(page.getByLabel('Nombre')).toHaveValue('Mili Demo');
  await expect(page.getByLabel('WhatsApp')).toHaveValue('11 4455-6677');
  await expect(page.getByLabel('Fecha')).toHaveValue(/-03-20$/);
  await page.getByLabel('Nombre').fill('Mili');
  await page.getByRole('button', { name: 'Cargar la consulta' }).click();
  await expect(page.getByRole('heading', { name: 'Mili' })).toBeVisible();
  await expect(page.getByLabel('En qué está')).toHaveValue('contactada');

  await page.getByLabel('Tus notas').fill('Le paso fotos de cejas el lunes.');
  await expect.poll(async () => (await sql<{ notes: string }>("select notes from inquiries where contact_name = 'Mili'"))[0]!.notes).toBe('Le paso fotos de cejas el lunes.');
  // Las notas pueden hablar de una clienta: no quedan escritas en el teléfono.
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('cejas');

  await page.getByLabel('En qué está').selectOption('descartada');
  await page.getByRole('dialog').getByText('No contestó más').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(aviso(page)).toContainText('Ahora está en «No avanzó».');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByLabel('En qué está')).toHaveValue('contactada');
});

test('las sospechosas van aparte y se rescatan', async ({ page, request, baseURL }) => {
  await llega(request, baseURL!, { kind: 'clienta', services: [], name: 'Robot Ficticio', contact: 'robot@example.com', detail: 'cheap links', website: 'http://x' });
  await page.goto('/panel/consultas/');
  await expect(page.getByRole('link', { name: /Robot Ficticio/ })).toHaveCount(0);
  await page.getByRole('link', { name: /^Sospechosas/ }).click();
  await page.getByRole('link', { name: /Robot Ficticio/ }).click();
  await expect(page.getByText('Parece enviada por un robot.')).toBeVisible();
  await page.getByRole('button', { name: 'Es de verdad' }).click();
  await expect(page.getByText('Parece enviada por un robot.')).toHaveCount(0);
  await expect(page.getByLabel('En qué está')).toHaveValue('nueva');
});

test('se busca por nombre, por teléfono y sin acentos', async ({ page }) => {
  await page.goto('/panel/consultas/');
  for (const q of ['lucia', '2233-4455', 'estudio ejemplo']) {
    await page.getByLabel('Buscar en todas las consultas').fill(q);
    await page.getByRole('button', { name: 'Buscar' }).click();
    await expect(page).toHaveURL(/\?q=/);
    await expect(page.getByRole('link', { name: /Lucía Ficticia/ }).first(), q).toBeVisible();
  }
});

test('borrar los datos de una persona pide contraseña y código', async ({ page, request, baseURL }) => {
  await llega(request, baseURL!, { ...produccion, type: 'video', detail: 'Otro pedido de la misma persona.' });
  await abrir(page, 'Lucía Ficticia');
  await expect(page.getByRole('heading', { name: 'Ya había escrito' })).toBeVisible();
  await page.getByRole('button', { name: 'Borrar los datos de esta persona' }).click();
  const hoja = page.getByRole('dialog', { name: 'Borrar los datos' });
  await expect(hoja).toContainText('también de su otra consulta');
  await hoja.getByLabel('Tu contraseña', { exact: true }).fill('no es esta');
  await hoja.getByLabel('Código de seis cifras').fill('123456');
  await hoja.getByRole('button', { name: 'Borrar los datos' }).click();
  await expect(hoja.getByText('La contraseña no coincide.')).toBeVisible();
  await identificarse(hoja);
  await hoja.getByRole('button', { name: 'Borrar los datos' }).click();
  await expect(aviso(page)).toContainText('Se borraron sus datos de 2 consultas.');
  expect(await sql("select count(*)::int as n from inquiries where contact_name like 'Lucía%' or contact_email like 'lucia%' or message like 'Otro pedido%'")).toEqual([{ n: 0 }]);
  // El trabajo que quedó en la agenda llevaba su nombre.
  expect(await sql("select title, location from bookings where title like '%Lucía%' or title = 'Trabajo sin datos'")).toEqual([{ title: 'Trabajo sin datos', location: null }]);
});
