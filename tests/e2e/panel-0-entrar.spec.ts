// Lo primero que hace Jenny: abrir la invitación, activar el código y pasar el contenido al panel. Deja la sesión
// abierta para el resto de las pruebas.
import { SESION } from '../../playwright.panel.config';
import { aviso, codigo, CONTRASENA, expect, guardarPersona, invitar, sql, test } from './panel/ayudas';

test.describe.configure({ mode: 'serial' });
let enlace = '';

test('la invitación: la clave se borra de la dirección y el código es obligatorio', async ({ page }) => {
  enlace = invitar('jenny@example.com', 'Jenny');
  // Si justo se corta la conexión, la invitación no se pierde: la clave ya no está en la dirección, pero reintentar alcanza.
  await page.route('**/api/panel/ingresar/', (ruta) => ruta.abort('internetdisconnected'), { times: 1 });
  await page.goto(enlace);
  await expect(page.getByRole('heading', { name: 'No pudimos abrir tu invitación' })).toBeVisible();
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('heading', { name: 'Hola, Jenny' })).toBeVisible();
  expect(page.url()).toMatch(/\/panel\/invitacion\/$/);
  await expect(page.getByLabel('Tu email')).toHaveValue('jenny@example.com');

  await page.getByLabel('Contraseña nueva', { exact: true }).fill('jennyrojas2026!!');
  await page.getByRole('button', { name: 'Guardar y seguir' }).click();
  await expect(page.getByText('Esa contraseña es fácil de adivinar')).toBeVisible();
  await page.getByLabel('Contraseña nueva', { exact: true }).fill(CONTRASENA);
  await page.getByRole('button', { name: 'Guardar y seguir' }).click();

  await expect(page.getByRole('heading', { name: 'Un código, además de la contraseña' })).toBeVisible();
  // Sin el código, no se entra a ninguna pantalla.
  await page.goto('/panel/consultas/');
  await expect(page).toHaveURL(/\/panel\/ingresar\/activar\/$/);
  await page.getByRole('button', { name: 'Empezar' }).click();
  await expect(page.getByRole('link', { name: 'Abrir Contraseñas' })).toHaveAttribute('href', /^otpauth:\/\/totp\/Jenny%20Rojas%3Ajenny%40example\.com\?secret=[A-Z2-7]{32}/);
  await page.getByText('¿No se abre?').click();
  const clave = (await page.locator('.copiable').innerText()).replace(/\s/g, '');

  await page.getByLabel('Escribí el código').fill('000000');
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText('El código no coincide')).toBeVisible();
  await page.getByLabel('Escribí el código').fill(codigo(clave));
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.locator('.codigos li')).toHaveCount(8);
  guardarPersona('jenny', { clave, recuperacion: await page.locator('.codigos li').allInnerTexts() });

  await page.getByRole('button', { name: 'Entrar al panel' }).click();
  await expect(page.getByText('Primero guardalos y marcá la casilla.')).toBeVisible();
  await page.getByLabel('Ya los guardé').check();
  await page.getByRole('button', { name: 'Entrar al panel' }).click();
  await expect(page.getByRole('heading', { name: 'Hola, Jenny' })).toBeVisible();
  await page.context().storageState({ path: SESION });
});

test('el enlace de la invitación sirve una sola vez', async ({ page }) => {
  await page.goto(enlace);
  await expect(page.getByText('Este enlace ya se usó o venció. Pedí uno nuevo.')).toBeVisible();
  await page.goto('/panel/invitacion/');
  await expect(page.getByText('abrí el enlace que te mandaron')).toBeVisible();
});

test.describe('carga inicial', () => {
  test.use({ storageState: SESION });

  test('con el panel vacío es lo primero, propone no mostrar ninguna foto sin permiso y sigue si se corta', async ({ page }) => {
    await page.goto('/panel/');
    await expect(page.getByRole('heading', { name: 'Primero, la carga inicial' })).toBeVisible();
    await expect(page.getByLabel('Nuevo trabajo')).toHaveCount(0);
    await page.goto('/panel/trabajos/');
    await expect(page).toHaveURL(/\/panel\/carga\/$/);

    // Lo seguro ya viene elegido. Para las pruebas que siguen, alguien decide mostrarlas por un plazo.
    await expect(page.getByLabel('No mostrar ninguna')).toBeChecked();
    await page.getByLabel('Mostrarlas hasta otro día').check();
    await page.getByRole('button', { name: 'Pasar todo al panel' }).click();
    await expect(page.getByText('Elegí hasta qué día se pueden mostrar.')).toBeVisible();
    await page.getByLabel('Mostrarlas 30 días').check();

    // La cuarta foto se corta del todo: se ve por dónde va y se retoma.
    let cortar = true;
    await page.route('**/api/panel/accion/', async (ruta) => {
      const d = ruta.request().postDataJSON() as { accion: string; datos: { id?: string } };
      if (cortar && d.accion === 'importar.foto' && d.datos.id === 'f05') await ruta.abort('connectionreset'); else await ruta.continue();
    });
    await page.getByRole('button', { name: 'Pasar todo al panel' }).click();
    await expect(page.getByText('Lo que ya pasó no se pierde: van 3 de 8.')).toBeVisible({ timeout: 20_000 });
    cortar = false;
    await page.getByRole('button', { name: 'Seguir' }).click();
    await expect(page.getByRole('heading', { name: 'Listo' })).toBeVisible({ timeout: 40_000 });
    // Un trabajo tiene una foto que nunca estuvo publicada: queda en borrador, y dice por qué.
    await expect(page.getByText('Quedó algo en borrador')).toBeVisible();
    await page.getByRole('button', { name: 'Ir al inicio' }).click();

    // Una de las ocho nunca estuvo publicada: esa no se muestra ni por un plazo hasta que haya permiso.
    await expect(page.getByRole('link', { name: /7 fotos se ven por un plazo/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Una foto no se puede mostrar/ })).toBeVisible();
    // El WhatsApp y el mail ya vienen cargados: no se piden. Aparecer en Google sigue siendo una decisión.
    await expect(page.getByRole('link', { name: /Aparecer en Google/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Tu WhatsApp|Tu email/ })).toHaveCount(0);
    await expect(page.getByLabel('Nuevo trabajo')).toBeAttached();
    const [docs] = await sql<{ n: number; publicados: number }>('select count(*)::int as n, count(published)::int as publicados from documents');
    expect(docs!.publicados).toBe(docs!.n - 1);
    await page.goto('/panel/carga/');
    await expect(page.getByText('Ya está hecha')).toBeVisible();
    await expect(aviso(page)).toBeEmpty();
  });
});
