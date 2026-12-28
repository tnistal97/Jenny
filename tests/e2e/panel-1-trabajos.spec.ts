// La tarea reina: publicar un trabajo desde el celular. Y lo que puede salir mal en el camino.
import { type Page } from '@playwright/test';
import { SESION } from '../../playwright.panel.config';
import { aviso, expect, fotos, guardado, sql, test } from './panel/ayudas';

const nuevo = (page: Page) => page.getByLabel('Nuevo trabajo');
const idDe = (page: Page) => /trabajos\/([0-9a-f-]{36})/.exec(page.url())![1]!;
const grupo = (page: Page, nombre: string | RegExp) => page.getByRole('group', { name: nombre });
const nombres = (page: Page) => page.locator('.filas > li .cuerpo > b').allInnerTexts();

test('seis fotos con la red cortada en la tercera, y publicar', async ({ page, context }) => {
  test.setTimeout(110_000);
  await page.goto('/panel/');
  const partes: string[] = [];
  await page.route('**/api/panel/fotos/parte/**', async (ruta) => {
    partes.push(new URL(ruta.request().url()).searchParams.get('foto')!);
    if (partes.length === 3) { await context.setOffline(true); await ruta.abort('internetdisconnected'); } else await ruta.continue();
  });
  const elegidas = await fotos(6);
  const empezo = Date.now();
  await nuevo(page).setInputFiles(elegidas);
  await expect(page).toHaveURL(/\/panel\/trabajos\/[0-9a-f-]{36}\/$/);
  const id = idDe(page);

  // Se corta en la tercera: lo dice con números, y avisa que lo escrito se guarda después.
  await expect(page.getByText('Van 2 de 6. Sigue sola cuando vuelva.')).toBeVisible();
  await expect(page.getByText('Sin conexión. Lo que escribas se guarda cuando vuelva.')).toBeVisible();
  await page.getByLabel('Título', { exact: true }).fill('Piel de ventana');
  await expect(guardado(page)).toHaveText('Sin conexión: se guarda cuando vuelva');
  // Sin red no se cambia de pantalla: se perdería el lugar.
  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await expect(aviso(page)).toContainText('Esperá a que vuelva para cambiar de pantalla');
  await expect(page).toHaveURL(new RegExp(id));

  await context.setOffline(false);
  await expect(guardado(page)).toHaveText('Guardado');
  // Mientras siguen subiendo, completa lo demás.
  await grupo(page, '¿Qué hiciste vos?').getByText('Maquillaje').click();
  await grupo(page, '¿Qué hay que mirar primero?').getByText('Piel').click();
  await page.getByLabel('Una frase').fill('Luz de costado y casi nada más.');
  await page.getByRole('button', { name: 'Fotografía', exact: true }).click();
  const hoja = page.getByRole('dialog', { name: 'Quién trabajó' });
  await hoja.getByLabel('Nombre').fill('Lucía Ficticia');
  await expect(hoja.getByLabel('Puede aparecer en el sitio')).not.toBeChecked();
  await hoja.getByRole('button', { name: 'Cerrar' }).click();

  // Un solo permiso para todas, también para las que todavía no llegaron. Sin constancia no se guarda.
  await grupo(page, 'Quien aparece').getByText('Dijo que sí').click();
  await grupo(page, /^Quien sacó/).getByText('La saqué yo').click();
  await expect(page.getByText('Anotá quién dijo que sí, por dónde y cuándo.')).toBeVisible();
  await page.getByLabel(/^Quién dijo que sí/).fill('Lucía, por WhatsApp, el 27 de diciembre');

  await expect(page.locator('.avance')).toHaveCount(0, { timeout: 60_000 });
  // Solo la que se cortó se mandó otra vez: las dos que ya habían llegado, no.
  const veces = [...new Set(partes)].map((foto) => partes.filter((p) => p === foto).length);
  expect(veces).toHaveLength(6);
  expect(veces.filter((_, i) => i !== 2)).toEqual([1, 1, 1, 1, 1]);
  await expect(page.locator('.grilla-fotos > li')).toHaveCount(6);

  await expect(page.getByRole('button', { name: /para publicar/ })).toHaveCount(0, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(aviso(page)).toContainText('Publicado. Ya se ve en el sitio.', { timeout: 15_000 });
  const segundos = (Date.now() - empezo) / 1000;
  expect(segundos, 'seis fotos en menos de tres minutos').toBeLessThan(180);

  const [doc] = await sql<{ key: string; published: { title: string; photos: Array<{ photoId: string }>; credits: unknown[] } }>('select key, published from documents where id = $1', [id]);
  expect(doc!.key).toBe('piel-de-ventana');
  expect(doc!.published.photos).toHaveLength(6);
  expect(doc!.published.credits).toEqual([{ role: 'Fotografía', name: 'Lucía Ficticia', account: null, visible: false }]);
  const filas = await sql<{ id: string; alt: string; subject_permission: string; author_permission: string }>('select id, alt, subject_permission, author_permission from photos where id = any($1)', [doc!.published.photos.map((p) => p.photoId)]);
  const porId = new Map(filas.map((f) => [f.id, f]));
  doc!.published.photos.forEach((p, i) => expect(porId.get(p.photoId)).toMatchObject({ alt: `Piel de ventana, foto ${i + 1} de 6`, subject_permission: 'autorizada', author_permission: 'propia' }));
});

test('publicar sin terminar dice qué falta y lleva a cada lugar', async ({ page }) => {
  await page.goto('/panel/trabajos/');
  await nuevo(page).setInputFiles(await fotos(1));
  await expect(page.getByRole('heading', { name: 'Nuevo trabajo' })).toBeVisible();
  await expect(page.locator('.avance')).toHaveCount(0, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  const hoja = page.getByRole('dialog', { name: 'Para publicar falta' });
  await expect(hoja.getByRole('listitem')).toHaveText(['Falta el permiso de quien aparece.', 'Falta el permiso de quien sacó la foto.', 'Falta el título.', 'Falta marcar qué mirar primero: ojos y cejas, piel o labios.', 'Falta marcar qué hiciste vos: maquillaje, peinado o cejas.']);
  await hoja.getByRole('button', { name: 'Falta el título.' }).click();
  await expect(page.getByLabel('Título', { exact: true })).toBeFocused();

  // Marcó que dijeron que sí pero no anotó quién: dice justo eso, y lo lleva a ese campo.
  await grupo(page, /^Quien aparece/).getByText('Dijo que sí').click();
  await grupo(page, /^Quien sacó/).getByText('La saqué yo').click();
  await expect(guardado(page)).toHaveText('Sin guardar: revisá lo marcado');
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await hoja.getByRole('button', { name: 'Falta anotar quién dijo que sí, por dónde y cuándo.' }).click();
  await expect(page.getByLabel(/^Quién dijo que sí/)).toBeFocused();
  // Si el panel se recarga mientras busca la fecha en WhatsApp, lo marcado sigue.
  await page.reload();
  await expect(grupo(page, /^Quien aparece/).getByLabel('Dijo que sí')).toBeChecked();
  await page.getByLabel(/^Quién dijo que sí/).fill('Ella misma, por WhatsApp, hoy');
  await expect(guardado(page)).toHaveText('Guardado');
  // Con contar algo alcanza para que pueda aparecer en Google: no hay otro interruptor escondido.
  await expect(page.getByText('Puede aparecer en Google', { exact: true })).toBeVisible();
});

test('Atrás cierra la hoja abierta y no se va de la pantalla', async ({ page }) => {
  const [t] = await sql<{ id: string }>("select id from documents where key = 'piel-de-ventana'");
  await page.goto('/panel/trabajos/');
  await page.getByRole('link', { name: /Piel de ventana/ }).click();
  await expect(page.getByRole('heading', { name: 'Piel de ventana' })).toBeVisible();
  const aca = page.url();
  expect(aca).toContain(t!.id);
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: /^Foto 1 de 6/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(page.url()).toBe(aca);
  }
  // Cerrada con el botón, no deja un paso de más: el próximo Atrás vuelve a la lista.
  await page.getByRole('button', { name: /^Foto 1 de 6/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(300);
  await page.goBack();
  await expect(page).toHaveURL(/\/panel\/trabajos\/$/);
  await expect(page.getByRole('heading', { name: 'Trabajos' })).toBeVisible();
});

test('las fotos se ordenan con botones y la tapa cambia, con vuelta atrás', async ({ page }) => {
  const [t] = await sql<{ id: string }>("select id from documents where key = 'piel-de-ventana'");
  await page.goto(`/panel/trabajos/${t!.id}/`);
  const orden = async () => (await sql<{ ids: string[] }>("select array(select jsonb_array_elements(draft->'photos')->>'photoId') as ids from documents where id = $1", [t!.id]))[0]!.ids;
  const antes = await orden();
  await page.getByRole('button', { name: /^Foto 2 de 6/ }).click();
  const hoja = page.getByRole('dialog', { name: 'Foto 2 de 6' });
  await hoja.getByRole('button', { name: 'Que sea la tapa' }).click();
  await expect(page.getByRole('dialog', { name: 'Foto 1 de 6' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
  await expect(aviso(page)).toContainText('Cambiaste la tapa.');
  await expect(guardado(page)).toHaveText('Guardado');
  expect((await orden())[0]).toBe(antes[1]);
  await expect(page.getByText('Publicado, con cambios sin publicar')).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect.poll(orden).toEqual(antes);
  await expect(page.getByText('Publicado', { exact: true }).first()).toBeVisible();
});

test('sumar una foto a un trabajo publicado no hereda el permiso de las demás', async ({ page }) => {
  const [t] = await sql<{ id: string }>("select id from documents where key = 'piel-de-ventana'");
  await page.goto(`/panel/trabajos/${t!.id}/`);
  await page.getByLabel('Sumar fotos').setInputFiles(await fotos(1));
  // Se puede cambiar de pantalla: la barra recuerda que hay una subiendo, y al volver ya está en su lugar.
  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Más', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.locator('.grilla-fotos > li')).toHaveCount(7, { timeout: 30_000 });
  await expect(page.getByText('La foto 7 tiene otros permisos.')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Publicar cambios' }).click();
  await expect(page.getByRole('dialog', { name: 'Para publicar falta' })).toContainText('Falta el permiso de quien aparece, en la foto 7.');
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
  // Sacarla del trabajo tiene vuelta atrás.
  await page.getByRole('button', { name: /^Foto 7 de 7/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sacarla de este trabajo' }).click();
  await expect(aviso(page)).toContainText('La sacaste de este trabajo.');
  await expect(page.locator('.grilla-fotos > li')).toHaveCount(6);
  await expect(guardado(page)).toHaveText('Guardado');
});

test('la lista se ordena arrastrando o con flechas, y se deshace', async ({ page }) => {
  await page.goto('/panel/trabajos/');
  await page.getByRole('button', { name: 'Ordenar' }).click();
  const antes = await nombres(page);
  const agarre = (n: number) => page.locator('.filas > li').nth(n).locator('.agarre');
  const [a, c] = [(await agarre(0).boundingBox())!, (await agarre(2).boundingBox())!];
  await page.mouse.move(a.x + 20, a.y + 20);
  await page.mouse.down();
  await page.mouse.move(a.x + 20, c.y + 22, { steps: 10 });
  await page.mouse.up();
  await expect(aviso(page)).toContainText('Orden guardado');
  expect(await nombres(page)).toEqual([antes[1], antes[2], antes[0], ...antes.slice(3)]);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(aviso(page)).toContainText('Volvió al orden anterior.');
  expect(await nombres(page)).toEqual(antes);

  const bajar = page.getByRole('button', { name: `Bajar ${antes[0]}` });
  await bajar.focus();
  await page.keyboard.press('Enter');
  await expect(aviso(page)).toContainText('Orden guardado');
  expect((await nombres(page)).slice(0, 2)).toEqual([antes[1], antes[0]]);
  // Con teclado, el foco sigue en la misma flecha: se puede seguir bajando.
  await expect(bajar).toBeFocused();
  await expect.poll(async () => (await sql<{ title: string }>("select draft->>'title' as title from documents where kind = 'proyecto' and archived_at is null order by position limit 1"))[0]!.title).toBe(antes[1]);
  await page.getByRole('button', { name: `Subir ${antes[0]}` }).click();
  await expect.poll(() => nombres(page)).toEqual(antes);
  // El último llega arriba de un toque.
  const ultimo = antes.at(-1)!;
  await page.locator('.filas > li').last().getByRole('button', { name: `Poner primero ${ultimo}` }).click();
  await expect.poll(() => nombres(page)).toEqual([ultimo, ...antes.slice(0, -1)]);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect.poll(() => nombres(page)).toEqual(antes);
});

test('ocultar se deshace sin publicar lo que estaba a medio escribir', async ({ page }) => {
  const [t] = await sql<{ id: string }>("select id from documents where key = 'piel-de-ventana'");
  await page.goto(`/panel/trabajos/${t!.id}/`);
  await page.getByLabel('Una frase').fill('Un cambio que todavía no quiero mostrar.');
  await expect(guardado(page)).toHaveText('Guardado');
  await page.getByRole('button', { name: 'Ocultar del sitio' }).click();
  await expect(aviso(page)).toContainText('Ya no se ve en el sitio.');
  const estado = async () => (await sql<{ publicada: string | null; borrador: string }>("select published->>'summary' as publicada, draft->>'summary' as borrador from documents where id = $1", [t!.id]))[0]!;
  expect((await estado()).publicada).toBeNull();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(aviso(page)).toContainText('Listo, quedó como estaba.');
  expect(await estado()).toEqual({ publicada: 'Luz de costado y casi nada más.', borrador: 'Un cambio que todavía no quiero mostrar.' });
  await expect(page.getByText('Publicado, con cambios sin publicar')).toBeVisible();

  // Descartar también tiene vuelta, y una versión anterior se puede traer.
  await page.getByRole('button', { name: 'Descartar los cambios sin publicar' }).click();
  await expect(page.getByLabel('Una frase')).toHaveValue('Luz de costado y casi nada más.');
  await page.getByRole('button', { name: 'Versiones anteriores' }).click();
  await expect(page.getByRole('dialog').getByRole('listitem').first()).toContainText('Es la que se ve ahora');
});

test('archivar saca de la lista y se recupera', async ({ page }) => {
  await page.goto('/panel/trabajos/');
  const borrador = page.getByRole('link', { name: /Trabajo sin título/ });
  await borrador.click();
  await page.getByRole('button', { name: 'Archivar este trabajo' }).click();
  await expect(page).toHaveURL(/\/panel\/trabajos\/$/);
  await expect(borrador).toHaveCount(0);
  await page.getByRole('link', { name: 'Archivados (1)' }).click();
  await page.getByRole('button', { name: 'Recuperar' }).click();
  await expect(page.getByText('No hay nada archivado.')).toBeVisible();
  // Al volver con el botón del navegador, la lista está al día.
  await page.goBack();
  await expect(borrador).toBeVisible();
});

test('dos teléfonos con el mismo trabajo: nadie pisa a nadie sin enterarse', async ({ page, browser }) => {
  const [t] = await sql<{ id: string }>("select id from documents where key = 'piel-satinada'");
  const otro = await browser.newContext({ storageState: SESION });
  const tablet = await otro.newPage();
  await Promise.all([page.goto(`/panel/trabajos/${t!.id}/`), tablet.goto(`/panel/trabajos/${t!.id}/`)]);
  await tablet.getByLabel('Una frase').fill('Desde la tablet.');
  await expect(guardado(tablet)).toHaveText('Guardado');
  await page.getByLabel('Una frase').fill('Desde el teléfono.');
  await expect(page.getByText('Esto se cambió desde otro lado mientras lo editabas.')).toBeVisible();
  await expect(page.getByLabel('Una frase')).toHaveValue('Desde el teléfono.');
  await page.getByRole('button', { name: 'Con lo que tengo acá' }).click();
  await expect(guardado(page)).toHaveText('Guardado');
  await tablet.getByLabel('Una frase').fill('Otra vez la tablet.');
  await tablet.getByRole('button', { name: 'Con lo del otro lado' }).click();
  await expect(tablet.getByLabel('Una frase')).toHaveValue('Desde el teléfono.');
  await otro.close();
  await page.getByRole('button', { name: 'Descartar los cambios sin publicar' }).click();
  await expect(aviso(page)).toContainText('Volvió a lo que está publicado.');
});

test('lo escrito sin conexión no se pierde aunque se cierre el panel', async ({ page, context }) => {
  const [t] = await sql<{ id: string }>("select id from documents where key = 'cejas-hacia-arriba'");
  await page.goto(`/panel/trabajos/${t!.id}/`);
  await context.setOffline(true);
  await page.getByLabel('Título', { exact: true }).fill('Cejas peinadas');
  await expect(guardado(page)).toHaveText('Sin conexión: se guarda cuando vuelva');
  await page.close({ runBeforeUnload: false });
  await context.setOffline(false);
  const otra = await context.newPage();
  await otra.goto(`/panel/trabajos/${t!.id}/`);
  await expect(otra.getByLabel('Título', { exact: true })).toHaveValue('Cejas hacia arriba');
  await expect(otra.getByText('Quedó algo sin guardar en este celular')).toBeVisible();
  await otra.getByRole('button', { name: 'Recuperarlo' }).click();
  await expect(otra.getByLabel('Título', { exact: true })).toHaveValue('Cejas peinadas');
  await expect(guardado(otra)).toHaveText('Guardado');
  await otra.getByRole('button', { name: 'Descartar los cambios sin publicar' }).click();
  await expect(otra.getByLabel('Título', { exact: true })).toHaveValue('Cejas hacia arriba');
});

test('si se cierra el panel apenas se escribe, igual se guarda', async ({ page, context }) => {
  const [t] = await sql<{ id: string }>("select id from documents where key = 'cejas-hacia-arriba'");
  const titulo = async () => (await sql<{ t: string }>("select draft->>'title' as t from documents where id = $1", [t!.id]))[0]!.t;
  await page.goto(`/panel/trabajos/${t!.id}/`);
  await page.getByLabel('Título', { exact: true }).fill('Escrito y cerrado');
  await page.goto('/panel/ingresar/');
  await expect.poll(titulo).toBe('Escrito y cerrado');
  const otra = await context.newPage();
  await otra.goto(`/panel/trabajos/${t!.id}/`);
  await otra.getByRole('button', { name: 'Descartar los cambios sin publicar' }).click();
  await expect.poll(titulo).toBe('Cejas hacia arriba');
});

test('destacar desde la lista se aplica en el momento si no había otra cosa pendiente', async ({ page }) => {
  await page.goto('/panel/trabajos/');
  await page.getByRole('button', { name: 'Ordenar' }).click();
  await page.getByRole('button', { name: 'Destacar Línea corta y rubor alto' }).click();
  await expect(aviso(page)).toContainText('Destacado.');
  const publicado = async () => (await sql<{ d: string }>("select published->>'featured' as d from documents where key = 'rubor-alto-y-linea-corta'"))[0]!.d;
  expect(await publicado()).toBe('true');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect.poll(publicado).toBe('false');

  // Lo cambiaron en otro lado después de abrir la lista: no lo pisa.
  await expect(page.getByRole('button', { name: 'Destacar Línea corta y rubor alto' })).toBeVisible();
  await sql(`update documents set draft = jsonb_set(draft, '{summary}', '"Escrito en la computadora."'), revision = revision + 1 where key = 'rubor-alto-y-linea-corta'`);
  await page.getByRole('button', { name: 'Destacar Línea corta y rubor alto' }).click();
  await expect(aviso(page)).toContainText('Este trabajo se cambió desde otro lado.');
  const [d] = await sql<{ summary: string }>("select draft->>'summary' as summary from documents where key = 'rubor-alto-y-linea-corta'");
  expect(d!.summary).toBe('Escrito en la computadora.');
  await sql("update documents set draft = published, revision = revision + 1 where key = 'rubor-alto-y-linea-corta'");
});

test('una foto que llega mientras ordena no se pierde, y la que no se pudo preparar se reintenta', async ({ page }) => {
  test.setTimeout(80_000);
  await page.goto('/panel/');
  let soltar = () => {};
  let terminadas = 0;
  let falla = true;
  const preparadas = new Set<string>();
  await page.route('**/api/panel/accion/', async (ruta) => {
    const { accion, datos } = ruta.request().postDataJSON() as { accion: string; datos: { id: string } };
    if (accion === 'foto.terminar' && ++terminadas === 3) await new Promise<void>((seguir) => { soltar = seguir; });
    if (accion === 'foto.preparar') {
      preparadas.add(datos.id);
      if (falla && [...preparadas].indexOf(datos.id) === 2) { await ruta.fulfill({ status: 500, contentType: 'text/plain', body: 'se cayó' }); return; }
    }
    await ruta.continue();
  });
  await nuevo(page).setInputFiles(await fotos(3));
  const puestas = page.locator('.grilla-fotos > li[data-id]');
  await expect(puestas).toHaveCount(2, { timeout: 20_000 });
  await page.getByLabel('Título', { exact: true }).fill('Ondas de costado');
  const id = idDe(page);
  const orden = async () => (await sql<{ ids: string[] }>("select array(select jsonb_array_elements(draft->'photos')->>'photoId') as ids from documents where id = $1", [id]))[0]!.ids;
  const [a, b] = await orden();

  await page.getByRole('button', { name: /^Foto 2 de 2/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Que sea la tapa' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
  await expect.poll(orden).toEqual([b, a]);
  // Llega la tercera y, recién entonces, deshace: la nueva no estaba en el orden anterior y se queda igual.
  soltar();
  await expect(puestas).toHaveCount(3);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect.poll(async () => (await orden()).slice(0, 2)).toEqual([a, b]);
  expect(await orden()).toHaveLength(3);

  // El servidor falló cuatro veces con la tercera: lo dice en esa foto, y con un toque sigue.
  const tercera = puestas.nth(2);
  await expect(tercera.getByRole('alert')).toHaveText('El servidor no respondió. Probá de nuevo en un momento.', { timeout: 25_000 });
  falla = false;
  await tercera.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('button', { name: /^Foto 3 de 3\. Falta la descripción/ })).toBeVisible({ timeout: 20_000 });

  // La descripción es de la foto: se guarda sola, y al volver a abrirla está.
  await page.getByRole('button', { name: /^Foto 3 de 3/ }).click();
  const hoja = page.getByRole('dialog', { name: 'Foto 3 de 3' });
  await hoja.getByLabel('Descripción para quien no puede verla').fill('Ondas marcadas, de perfil.');
  await expect(hoja.locator('.guardado')).toHaveText('Guardado');
  await hoja.getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: /^Foto 3 de 3/ }).click();
  await expect(hoja.getByLabel('Descripción para quien no puede verla')).toHaveValue('Ondas marcadas, de perfil.');
  const [f] = await sql<{ alt: string }>('select alt from photos where id = $1', [(await orden())[2]]);
  expect(f!.alt).toBe('Ondas marcadas, de perfil.');
});
