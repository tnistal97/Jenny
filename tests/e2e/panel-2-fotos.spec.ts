// Permisos y retiro: lo más delicado del panel. Una foto retirada tiene que dejar de abrir, no solo dejar de verse.
import { aviso, expect, fotos, guardado, sql, test } from './panel/ayudas';

const direcciones = async (id: string) => (await sql<{ u: string }>("select jsonb_path_query(views, '$[*].files[*].*') #>> '{}' as u from photos where id = $1", [id])).map((x) => x.u).filter((u) => u.startsWith('publicas/')).map((u) => u.replace(/^publicas/, '/media'));

test('retirar son dos toques, y comprueba que ninguna dirección abra', async ({ page, request, playwright, baseURL }) => {
  const [f] = await sql<{ id: string }>("select p.id from photos p join document_photos d on d.photo_id = p.id join documents x on x.id = d.document_id where x.key = 'labio-rosa-ladrillo' and d.side = 'published'");
  const urls = await direcciones(f!.id);
  expect(urls.length).toBeGreaterThan(10);
  expect((await request.get(urls[0]!)).status()).toBe(200);

  await page.goto(`/panel/fotos/${f!.id}/`);
  await page.getByRole('button', { name: 'Retirar ya' }).click();
  const hoja = page.getByRole('dialog');
  for (const donde of ['Sale ahora mismo de ', 'la página «Inicio»', '«Hair styling»', '«Glam luminoso»']) await expect(hoja).toContainText(donde);
  // Si se corta justo antes de comprobar, no afirma lo que no sabe.
  await page.route('**/media/**', (ruta) => ruta.abort('internetdisconnected'));
  await hoja.getByRole('button', { name: 'Retirar ya' }).click();
  await expect(hoja).toContainText('Ya salió del sitio. Se cortó la conexión antes de comprobar');
  await page.unroute('**/media/**');
  await hoja.getByRole('button', { name: 'Comprobar de nuevo' }).click();
  // Es de la carga inicial y la puesta en marcha no se cerró: su dirección vieja sigue abierta, y lo dice.
  await expect(hoja).toContainText('Ya no está en ninguna página, pero quien tenga guardada la dirección de antes todavía la puede abrir.');
  await expect(hoja).toContainText('el último paso de la puesta en marcha');
  for (const u of urls) expect((await request.get(u)).status(), u).toBe(404);
  await hoja.getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByRole('heading', { name: 'Foto retirada' })).toBeVisible();

  // El trabajo que la usaba lo dice, y Inicio también.
  await page.goto('/panel/trabajos/');
  await expect(page.getByRole('link', { name: /Glam luminoso/ })).toContainText('No se ve en el sitio');
  await page.getByRole('link', { name: /Glam luminoso/ }).click();
  await expect(page.getByText('Publicado, pero no se ve en el sitio')).toBeVisible();
  await page.getByRole('button', { name: 'Ver qué falta' }).click();
  await expect(page.getByRole('dialog', { name: 'Para que se vea falta' })).toContainText('Retiraste la foto 1: sacala de este trabajo o recuperala en Fotos.');
  await page.goto('/panel/fotos/?ver=retiradas');
  await expect(page.locator('.muro li')).toHaveCount(1);
  // Se reconoce cuál es, y esa miniatura es solo del panel.
  const mini = page.locator('.muro img.retirada');
  expect(await mini.evaluate(async (i: HTMLImageElement) => { await i.decode(); return i.naturalWidth; })).toBeGreaterThan(200);
  const afuera = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  expect((await afuera.get((await mini.getAttribute('src'))!)).status()).toBe(401);
  await afuera.dispose();
});

test('una foto retirada vuelve solo si ella lo decide', async ({ page, request, playwright, baseURL }) => {
  const [f] = await sql<{ id: string }>('select id from photos where retired_at is not null');
  await page.goto(`/panel/fotos/${f!.id}/`);
  await page.getByRole('button', { name: 'Volver a usarla' }).click();
  await expect(aviso(page)).toContainText('Todavía no se ve: revisá sus permisos.', { timeout: 30_000 });
  await expect(page.getByText('Falta el permiso de quien aparece y el permiso de quien la sacó')).toBeVisible();
  const [url] = await direcciones(f!.id);
  // Tiene archivos otra vez, pero la dirección vieja no vuelve: es otra. Sin permiso se ve solo con la sesión del panel.
  expect((await request.get(url!)).status()).toBe(200);
  const afuera = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  expect((await afuera.get(url!)).status()).toBe(404);
  await afuera.dispose();

  // Con la puesta en marcha cerrada ya no hay direcciones viejas: retirada quiere decir retirada.
  await page.route('**/fotos/*', (ruta) => ruta.fulfill({ status: 404 }));
  await page.getByRole('button', { name: 'Retirar ya' }).click();
  const hoja = page.getByRole('dialog');
  await hoja.getByRole('button', { name: 'Retirar ya' }).click();
  await expect(hoja).toContainText('La foto ya no está.');
  await expect(hoja).toContainText(/sus \d+ direcciones y ninguna abre: dan «no encontrada» \(404\)/);
  await hoja.getByRole('button', { name: 'Listo' }).click();
  await page.getByRole('button', { name: 'Volver a usarla' }).click();
  await expect(aviso(page)).toContainText('Todavía no se ve: revisá sus permisos.', { timeout: 30_000 });
});

test('un permiso necesita su constancia; un «no» la saca en el momento', async ({ page }) => {
  const [f] = await sql<{ id: string }>("select p.id from photos p join document_photos d on d.photo_id = p.id join documents x on x.id = d.document_id where x.key = 'labio-cacao-de-noche' and d.side = 'published'");
  await page.goto(`/panel/fotos/${f!.id}/`);
  await expect(page.getByText(/Ya se ve en el sitio, como en tu primera web, pero falta el permiso escrito/)).toBeVisible();
  const aparece = page.getByRole('group', { name: 'Quien aparece' });
  await aparece.getByText('Dijo que sí').click();
  // La decisión de mostrarla no sirve de constancia.
  const nota = page.getByLabel(/^Quién dijo que sí/);
  await expect(nota).toHaveValue('');
  await expect(page.getByText('Anotá quién dijo que sí, por dónde y cuándo.')).toBeVisible();
  await nota.fill('China, por Instagram, el 27/12');
  const leer = async () => (await sql('select subject_permission, author_permission, permission_note from photos where id = $1', [f!.id]))[0];
  await expect.poll(leer).toEqual({ subject_permission: 'autorizada', author_permission: 'pendiente', permission_note: 'China, por Instagram, el 27/12' });

  await page.getByRole('group', { name: 'Quien sacó la foto' }).getByText('Dijo que no').click();
  await expect.poll(async () => (await sql<{ n: number }>('select count(*)::int as n from publishable_photos where id = $1', [f!.id]))[0]!.n, { timeout: 1_900 }).toBe(0);
  await page.getByRole('group', { name: 'Quien sacó la foto' }).getByText('Falta preguntarle').click();
  // Después de un «no», volver atrás no alcanza: hace falta el permiso.
  await expect.poll(async () => (await sql('select author_permission, owner_decision from photos where id = $1', [f!.id]))[0]).toEqual({ author_permission: 'pendiente', owner_decision: null });
  expect((await sql<{ n: number }>('select count(*)::int as n from publishable_photos where id = $1', [f!.id]))[0]!.n).toBe(0);
});

test('pedir permiso arma el mensaje y lo abre en WhatsApp', async ({ page }) => {
  await page.goto('/panel/fotos/?ver=pedir');
  await page.locator('.muro a').first().click();
  await page.getByRole('button', { name: 'Pedir permiso por WhatsApp' }).click();
  const hoja = page.getByRole('dialog');
  const enlace = hoja.getByRole('link', { name: 'Abrir WhatsApp' });
  // Sin el número también sirve: WhatsApp deja elegir el chat.
  await expect(enlace).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=/);
  await hoja.getByLabel('Nombre').fill('Lucía');
  await hoja.getByLabel(/^WhatsApp/).fill('11 15 2233-4455');
  await expect(enlace).toHaveAttribute('href', /^https:\/\/wa\.me\/5491122334455\?text=/);
  expect(decodeURIComponent((await enlace.getAttribute('href'))!)).toContain('¡Hola, Lucía! Estoy armando mi web y me gustaría mostrar esta foto donde aparecés');
  await hoja.getByText('A quien sacó las fotos').click();
  await expect(hoja.locator('.mensaje')).toContainText('esta foto que sacaste');
});

test('la cara, tocando la foto, y un acercamiento arrastrando', async ({ page }) => {
  await page.goto('/panel/fotos/');
  const antes = await page.locator('.muro li').count();
  await page.getByLabel('Subir fotos').setInputFiles(await fotos(1, 1800));
  await expect(page.locator('.muro li')).toHaveCount(antes + 1, { timeout: 30_000 });
  await page.locator('.muro a').first().click();
  const foto = page.locator('.tocar');
  const caja = (await foto.boundingBox())!;
  await foto.tap({ position: { x: caja.width * 0.25, y: caja.height * 0.5 } });
  await expect(guardado(page)).toHaveText('Guardado');
  const id = page.url().split('/').at(-2)!;
  const marca = async () => (await sql<{ x: number; y: number; w: number | null }>('select focal_x as x, focal_y as y, face_width as w from photos where id = $1', [id]))[0]!;
  const p = await marca();
  expect(Math.abs(p.x - 25)).toBeLessThanOrEqual(1);
  expect(Math.abs(p.y - 50)).toBeLessThanOrEqual(1);
  // Queda marcada, y los tres recortes de abajo la siguen.
  expect(p.w).not.toBeNull();
  await expect(page.locator('.muestra img')).toHaveCount(3);
  for (const i of await page.locator('.muestra img').all()) await expect(i).toHaveCSS('object-position', `${p.x}% ${p.y}%`);
  // La caja donde se toca tiene la forma exacta de la foto: si no, el dedo marca un lugar y se guarda otro.
  await page.setViewportSize({ width: 390, height: 500 });
  const [baja, natural] = [(await foto.boundingBox())!, await foto.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth / i.naturalHeight)];
  expect(baja.width / baja.height).toBeCloseTo(natural, 1);
  await page.setViewportSize({ width: 390, height: 844 });

  // Una pausa después de un espacio guarda, pero no le toca lo que está escribiendo.
  const alt = page.getByLabel('Descripción para quien no puede verla');
  const llego = page.waitForResponse((r) => r.url().includes('_rsc') && r.url().includes(id));
  await alt.fill('Mujer con sombra ');
  await llego;
  await page.waitForTimeout(500);
  await alt.pressSequentially('lila');
  await expect(alt).toHaveValue('Mujer con sombra lila');
  await expect.poll(async () => (await sql<{ alt: string }>('select alt from photos where id = $1', [id]))[0]!.alt).toBe('Mujer con sombra lila');

  await page.getByRole('button', { name: 'Nuevo acercamiento' }).click();
  const zona = (await page.locator('.zona').boundingBox())!;
  await page.mouse.move(zona.x + zona.width * 0.05, zona.y + zona.height * 0.7);
  await page.mouse.down();
  await page.mouse.move(zona.x + zona.width * 0.55, zona.y + zona.height * 0.95, { steps: 6 });
  await page.mouse.up();
  await page.getByRole('dialog').getByRole('button', { name: 'Labios' }).click();
  await page.getByRole('button', { name: 'Crear el acercamiento' }).click();
  await expect(aviso(page)).toContainText('Acercamiento creado.', { timeout: 30_000 });
  const [v] = await sql<{ v: { crop: { x: number; y: number; width: number; height: number }; name: string } }>("select jsonb_path_query(views, '$[*] ? (@.id == \"detalle-labios\")') as v from photos where id = $1", [id]);
  expect(v!.v.name).toBe('Labios');
  expect(v!.v.crop.x).toBeCloseTo(0.05, 1);
  expect(v!.v.crop.width).toBeCloseTo(0.5, 1);
  expect(v!.v.crop.height).toBeCloseTo(0.25, 1);

  // No está en ningún lado: se puede borrar del todo, con una confirmación.
  await page.getByRole('button', { name: 'Borrar la foto' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Borrar la foto' }).click();
  await expect(page).toHaveURL(/\/panel\/fotos\/$/);
  expect(await sql('select id from photos where id = $1', [id])).toEqual([]);
});

test('un archivo que no es una foto lo dice y no frena a las demás', async ({ page }) => {
  await page.goto('/panel/fotos/');
  const antes = await page.locator('.muro li').count();
  const [buena] = await fotos(1);
  await page.getByLabel('Subir fotos').setInputFiles([{ name: 'nota.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('esto no es una foto, es texto') }, buena!]);
  await expect(page.getByText('Ese archivo no es una foto que se pueda usar.')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.muro li')).toHaveCount(antes + 1, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Entendido' }).click();
  await expect(page.getByText('Ese archivo no es una foto')).toHaveCount(0);
});

test('una foto de más de 15 MB se achica en el celular antes de subir', async ({ page }) => {
  test.setTimeout(90_000);
  const { default: sharp } = await import('sharp');
  const [ancho, alto] = [5200, 3900];
  const ruido = Buffer.from(Uint8Array.from({ length: 512 * 512 * 3 }, () => Math.floor(Math.random() * 256)));
  const baldosa = await sharp(ruido, { raw: { width: 512, height: 512, channels: 3 } }).png().toBuffer();
  const buffer = await sharp({ create: { width: ancho, height: alto, channels: 3, background: '#a08070' } }).composite([{ input: baldosa, tile: true }]).jpeg({ quality: 92 }).toBuffer();
  expect(buffer.length).toBeGreaterThan(15 * 1024 * 1024);
  let bytes = 0;
  await page.route('**/api/panel/fotos/parte/**', async (ruta) => { const n = ruta.request().postDataBuffer()?.length ?? 0; expect(n).toBeLessThanOrEqual(3 * 1024 * 1024); bytes += n; await ruta.continue(); });
  await page.goto('/panel/fotos/');
  const antes = await page.locator('.muro li').count();
  await page.getByLabel('Subir fotos').setInputFiles({ name: 'enorme.jpg', mimeType: 'image/jpeg', buffer });
  await expect(page.locator('.muro li')).toHaveCount(antes + 1, { timeout: 80_000 });
  expect(bytes).toBeGreaterThan(1024 * 1024);
  expect(bytes).toBeLessThanOrEqual(15 * 1024 * 1024);
  const [f] = await sql<{ width: number }>('select width from photos order by created_at desc limit 1');
  expect(f!.width).toBe(4096);
});
