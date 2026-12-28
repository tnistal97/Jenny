// Textos, listas y ajustes: se guardan solos, se publican cuando ella quiere y dicen qué falta.
import { aviso, expect, fotos, guardado, sql, test } from './panel/ayudas';

test('un texto se guarda solo a los dos segundos y no cambia el sitio hasta publicarlo', async ({ page }) => {
  await page.goto('/panel/mas/textos/contacto/');
  const leer = async () => (await sql<{ b: string; p: string }>("select draft->'fields'->>'titulo' as b, published->'fields'->>'titulo' as p from documents where kind = 'pagina' and key = 'contacto'"))[0]!;
  const titulo = page.getByLabel('Título', { exact: true });
  await titulo.fill('Escribime por WhatsApp');
  await page.waitForTimeout(1_000);
  expect((await leer()).b).toBe('Consultas y producciones');
  await expect(guardado(page)).toHaveText('Guardado');
  expect(await leer()).toEqual({ b: 'Escribime por WhatsApp', p: 'Consultas y producciones' });
  await expect(page.getByText('Publicado, con cambios sin publicar')).toBeVisible();

  // Vacío no se publica: dejaría la página sin título. Dice qué falta con el nombre del campo.
  await titulo.fill('');
  await expect(guardado(page)).toHaveText('Guardado');
  await page.getByRole('button', { name: 'Publicar cambios' }).click();
  await page.getByRole('dialog', { name: 'Para publicar falta' }).getByRole('button', { name: 'Falta «Título».' }).click();
  await expect(titulo).toBeFocused();
  await titulo.fill('Escribime por WhatsApp');
  // Publicar no espera los dos segundos: guarda lo último y lo publica.
  await page.getByRole('button', { name: 'Publicar cambios' }).click();
  await expect(aviso(page)).toContainText('Publicado. Ya se ve en el sitio.');
  expect((await leer()).p).toBe('Escribime por WhatsApp');

  await page.getByRole('button', { name: 'Versiones anteriores' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Traer' }).click();
  await expect(titulo).toHaveValue('Consultas y producciones');
  expect((await leer()).p).toBe('Escribime por WhatsApp');
});

test('la vista previa abre el sitio adentro del panel, con los borradores, y se apaga al cerrar', async ({ page, context }) => {
  await page.goto('/panel/mas/textos/contacto/');
  // La página la arma el sitio: acá se comprueba cuál se abre y con qué permiso.
  const pedido = page.waitForRequest((r) => new URL(r.url()).pathname === '/contacto/');
  await page.getByRole('button', { name: 'Ver cómo queda' }).click();
  expect((await (await pedido).allHeaders()).cookie).toMatch(/__prerender_bypass=\w+/);
  await expect(page.getByTitle('Vista previa del sitio, con los cambios sin publicar')).toBeVisible();
  await expect.poll(() => page.frames().map((f) => new URL(f.url()).pathname)).toContain('/contacto/');
  const apagada = page.waitForResponse(/vista-previa\/\?salir=1/);
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
  await apagada;
  await expect.poll(async () => (await context.cookies()).some((c) => c.name === '__prerender_bypass' && c.value !== '')).toBe(false);
});

test('unir palabras con un trabajo se elige de una lista, y un corchete suelto no se publica', async ({ page }) => {
  await page.goto('/panel/mas/textos/inicio/');
  const texto = page.getByLabel('Tu manera de trabajar', { exact: true });
  const antes = await texto.inputValue();
  await texto.fill('Una piel que respira. Nada más.');
  await texto.evaluate((t: HTMLTextAreaElement) => { t.focus(); t.setSelectionRange(0, 8); });
  await page.getByLabel('Unir unas palabras con un trabajo').selectOption({ label: 'Piel satinada' });
  await expect(texto).toHaveValue('[Una piel](piel-satinada) que respira. Nada más.');
  await texto.fill('Una piel](piel-satinada) que respira.');
  await page.getByRole('button', { name: 'Publicar cambios' }).click();
  await page.getByRole('dialog', { name: 'Para publicar falta' }).getByRole('button', { name: /quedó un corchete suelto/ }).click();
  await expect(texto).toBeFocused();
  await texto.fill('[Una piel](un-trabajo-que-no-existe) que respira.');
  await page.getByRole('button', { name: 'Publicar cambios' }).click();
  await expect(page.getByRole('dialog', { name: 'Para publicar falta' })).toContainText('nombra un trabajo que ya no está');
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
  await texto.fill(antes);
  await expect(guardado(page)).toHaveText('Guardado');
});

test('la foto de una página se sube desde ahí mismo', async ({ page }) => {
  await page.goto('/panel/mas/textos/sobre-jenny/');
  await page.getByRole('button', { name: 'Elegir una foto: Tu retrato' }).click();
  const hoja = page.getByRole('dialog', { name: 'Tu retrato' });
  await hoja.getByLabel('Subir una nueva').setInputFiles(await fotos(1));
  await expect(hoja).toHaveCount(0, { timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Cambiar: Tu retrato' })).toBeVisible();
  await expect(page.getByText('Todavía no se puede mostrar.')).toBeVisible();
  await expect(guardado(page)).toHaveText('Guardado');
  await page.getByRole('button', { name: 'Sacar: Tu retrato' }).click();
  await expect(page.getByRole('button', { name: 'Elegir una foto: Tu retrato' })).toBeVisible();
  await expect(guardado(page)).toHaveText('Guardado');
});

test('una pregunta nueva: se crea, se completa y se publica', async ({ page }) => {
  await page.goto('/panel/mas/preguntas/');
  await page.getByRole('button', { name: 'Nueva pregunta' }).click();
  await page.getByRole('dialog').getByLabel('Pregunta').fill('¿Venís a domicilio?');
  await page.getByRole('dialog').getByRole('button', { name: 'Seguir' }).click();
  await expect(page.getByRole('heading', { name: '¿Venís a domicilio?' })).toBeVisible();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Falta la respuesta.' }).click();
  await page.getByLabel('Respuesta').fill('Sí, en la ciudad. Contame el barrio.');
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(aviso(page)).toContainText('Publicada. Ya se ve en el sitio.');
  // «Verlo» lleva a donde está, no a una página que no existe.
  expect(await aviso(page).getByRole('link', { name: 'Verlo' }).getAttribute('href')).toBe('/#preguntas');
  await page.getByRole('link', { name: 'Preguntas', exact: true }).click();
  await expect(page.getByRole('link', { name: /¿Venís a domicilio\?/ })).toContainText('Publicada');
});

test('un testimonio sin permiso no se publica', async ({ page }) => {
  await page.goto('/panel/mas/testimonios/');
  await expect(page.getByText('Todavía no se ve en el sitio.')).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo testimonio' }).click();
  await page.getByRole('dialog').getByLabel('¿Quién lo dijo?').fill('Persona Ficticia');
  await page.getByRole('dialog').getByRole('button', { name: 'Seguir' }).click();
  await page.getByLabel('Qué dijo').fill('Me encantó cómo quedó.');
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Un comentario público no es un permiso');
  await page.getByRole('dialog').getByRole('listitem').getByRole('button').click();
  await page.getByLabel('Me dijo que sí a publicarlo').check();
  await page.getByLabel(/^Por dónde y cuándo/).fill('Por WhatsApp, el 27 de diciembre');
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(aviso(page)).toContainText('Publicado.');
});

test('una publicación de Instagram pide un enlace de verdad', async ({ page }) => {
  await page.goto('/panel/mas/instagram/');
  await page.getByRole('button', { name: 'Nueva publicación' }).click();
  const hoja = page.getByRole('dialog');
  await hoja.getByLabel('Enlace de Instagram').fill('javascript:alert(1)');
  await hoja.getByRole('button', { name: 'Seguir' }).click();
  await expect(hoja.getByText('El enlace tiene que empezar con https://')).toBeVisible();
  await hoja.getByLabel('Enlace de Instagram').fill('https://www.instagram.com/p/DXSTujlltiP/?igsh=abc');
  await hoja.getByRole('button', { name: 'Seguir' }).click();
  await expect(page.getByLabel('Enlace')).toHaveValue('https://www.instagram.com/p/DXSTujlltiP/?igsh=abc');
  await page.getByRole('button', { name: 'Archivar esta publicación' }).click();
  await expect(aviso(page)).toContainText('Archivada.');
});

test('el WhatsApp se escribe como siempre y queda con el formato que hace falta', async ({ page }) => {
  const cargado = async () => (await sql<{ w: string | null }>("select published->'values'->>'whatsapp' as w from documents where kind = 'ajuste' and key = 'contacto'"))[0]!.w;
  expect(await cargado()).toBe('5491154761017');
  // Si alguien lo borra, el panel lo pide.
  await page.goto('/panel/mas/ajustes/contacto/');
  const numero = page.getByLabel('WhatsApp', { exact: true });
  await numero.fill('');
  await expect.poll(cargado).toBeNull();
  await page.goto('/panel/');
  await page.getByRole('link', { name: /Tu WhatsApp/ }).click();
  await numero.fill('11 2345');
  await expect(page.getByText('Escribilo con el código de área: 11 2233 4455.')).toBeVisible();
  await expect(guardado(page)).toHaveText('Sin guardar: revisá lo marcado');
  await numero.fill('11 2345-6789');
  await expect(guardado(page)).toHaveText('Guardado');
  await expect(page.getByRole('link', { name: 'Probar que abre tu chat' })).toHaveAttribute('href', 'https://wa.me/5491123456789');
  expect(await cargado()).toBe('5491123456789');
  await page.goto('/panel/');
  await expect(page.getByRole('link', { name: /Tu WhatsApp/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /La foto de portada/ })).toBeVisible();
});

test('publicar varios cambios juntos desde Inicio', async ({ page }) => {
  for (const clave of ['portfolio', 'producciones']) {
    await page.goto(`/panel/mas/textos/${clave}/`);
    await page.getByLabel('Texto debajo del título').fill(`Texto nuevo de ${clave}.`);
    await expect(guardado(page)).toHaveText('Guardado');
  }
  await page.goto('/panel/');
  await page.getByRole('button', { name: /^Publicar los \d+ cambios$/ }).click();
  await expect(aviso(page)).toContainText('Publicado. Ya se ve en el sitio.');
  expect(await sql("select kind || '/' || key as cual from documents where published is not null and draft <> published and archived_at is null")).toEqual([]);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hola, Jenny' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Publicar/ })).toHaveCount(0);
});

test('bajar el contenido no lleva datos de clientas', async ({ page }) => {
  await page.goto('/panel/mas/copias/');
  const [bajada] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Bajar el contenido' }).click()]);
  expect(bajada.suggestedFilename()).toMatch(/^contenido-\d{4}-\d{2}-\d{2}\.json$/);
  const { readFile } = await import('node:fs/promises');
  const copia = JSON.parse(await readFile((await bajada.path())!, 'utf8')) as Record<string, unknown[]>;
  expect(Object.keys(copia)).toEqual(['formato', 'version', 'fecha', 'documentos', 'fotos', 'direcciones']);
  expect(copia.documentos!.length).toBeGreaterThan(20);
});
