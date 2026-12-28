// Quién entra y qué ve. El rol «soporte» mantiene el sitio y no puede leer una consulta por ningún camino.
import { CELULAR } from '../../playwright.panel.config';
import { aviso, codigoNuevo, CONTRASENA, entrar, estrenar, expect, identificarse, persona, sql, test } from './panel/ayudas';

test('entrar con contraseña y código, y salir sin dejar nada', async ({ browser }) => {
  const contexto = await browser.newContext({ ...CELULAR, storageState: undefined });
  const page = await contexto.newPage();
  await page.goto('/panel/consultas/');
  await expect(page).toHaveURL(/\/panel\/ingresar\/$/);
  // El llavero del iPhone reconoce los campos por esto.
  await expect(page.getByLabel('Email')).toHaveAttribute('autocomplete', 'username');
  await expect(page.getByLabel('Contraseña', { exact: true })).toHaveAttribute('autocomplete', 'current-password');
  await page.getByLabel('Email').fill('jenny@example.com');
  await page.getByLabel('Contraseña', { exact: true }).fill('otra cosa distinta');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('El email o la contraseña no coinciden.')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue('jenny@example.com');
  await page.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByLabel('Código de seis cifras')).toHaveAttribute('autocomplete', 'one-time-code');
  // Con la contraseña sola todavía no se ve nada.
  await page.goto('/panel/trabajos/');
  await expect(page).toHaveURL(/\/panel\/ingresar\/$/);
  await entrar(page, 'jenny@example.com');

  await page.evaluate(() => localStorage.setItem('panel:sin-guardar:x', '{}'));
  await page.goto('/panel/mas/');
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL(/\/panel\/ingresar\/$/);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await page.goto('/panel/');
  await expect(page).toHaveURL(/\/panel\/ingresar\/$/);
  await contexto.close();
});

test('sin el teléfono se entra con un código de recuperación, una sola vez', async ({ browser }) => {
  const contexto = await browser.newContext({ ...CELULAR, storageState: undefined });
  const page = await contexto.newPage();
  const [uno] = persona().recuperacion;
  const conRecuperacion = async () => {
    await page.goto('/panel/ingresar/');
    await page.getByLabel('Email').fill('jenny@example.com');
    await page.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA);
    await codigoNuevo();
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.getByRole('button', { name: /usar un código de recuperación/ }).click();
    await page.getByLabel('Código de recuperación').fill(uno!);
    await page.getByRole('button', { name: 'Entrar' }).click();
  };
  await conRecuperacion();
  await expect(page.getByText('Ese ya no sirve: te quedan 7 códigos.')).toBeVisible();
  await page.getByRole('button', { name: 'Seguir al panel' }).click();
  await expect(page.getByRole('heading', { name: 'Hola, Jenny' })).toBeVisible();
  await contexto.clearCookies();
  await conRecuperacion();
  await expect(page.getByText('El código no coincide.')).toBeVisible();
  await contexto.close();
});

test('soporte entra, edita el sitio y no ve consultas por ningún lado', async ({ page, browser, request, baseURL }) => {
  await request.post('/api/consultas/', { headers: { origin: baseURL! }, data: { kind: 'clienta', services: ['makeup'], name: 'Secreta Ficticia', contact: '11 9988 7766', detail: 'Algo privado', startedAt: Date.now() - 30_000, page: '/' } });
  await page.goto('/panel/mas/seguridad/');
  await page.getByRole('button', { name: 'Sumar a alguien' }).click();
  const hoja = page.getByRole('dialog');
  await hoja.getByLabel('Nombre').fill('Tomás Soporte');
  await hoja.getByLabel('Email').fill('soporte@example.com');
  await expect(hoja.getByLabel('Solo el sitio')).toBeChecked();
  await identificarse(hoja);
  await hoja.getByRole('button', { name: 'Crear el enlace' }).click();
  const enlace = await hoja.locator('.copiable').innerText();
  expect(enlace).toMatch(/\/panel\/invitacion\/#[\w-]{43}$/);

  const contexto = await browser.newContext({ ...CELULAR, storageState: undefined });
  const otra = await contexto.newPage();
  await estrenar(otra, enlace, 'soporte');
  await expect(otra.getByRole('navigation', { name: 'Panel' }).getByRole('link')).toHaveText(['Inicio', 'Trabajos', 'Más']);
  await expect(otra.locator('body')).not.toContainText('Secreta Ficticia');
  await expect(otra.locator('body')).not.toContainText('Consultas guardadas');
  const [c] = await sql<{ id: string }>("select id from inquiries where contact_name = 'Secreta Ficticia'");
  for (const ruta of ['/panel/consultas/', `/panel/consultas/${c!.id}/`, '/panel/consultas/nueva/', '/panel/agenda/', '/panel/mas/avisos/']) {
    await otra.goto(ruta);
    await expect(otra, ruta).toHaveURL(/\/panel\/$/);
  }
  // Tampoco pidiéndolo derecho al servidor.
  const pedidos = await otra.evaluate(async (id) => {
    const accion = (a: string, datos: object) => fetch('/api/panel/accion/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accion: a, datos }) }).then(async (r) => [r.status, JSON.stringify(await r.json())] as const);
    return Promise.all([accion('consulta.guardar', { id, fields: { notes: 'x' } }), accion('consulta.estado', { id, status: 'descartada' }), accion('copia.consultas', { password: 'x', code: '1' }), accion('agenda.guardar', { id: null, booking: {} }), accion('acceso.invitar', { name: 'x', email: 'x@example.com', role: 'duena', identity: { password: 'x', code: '1' } }),
      fetch('/api/panel/descarga/?que=consultas&permiso=1.x').then(async (r) => [r.status, await r.text()] as const)]);
  }, c!.id);
  for (const [estado, cuerpo] of pedidos) { expect(estado).toBe(403); expect(cuerpo).not.toContain('Ficticia'); }
  // Lo suyo sí puede.
  await otra.goto('/panel/mas/textos/portfolio/');
  await expect(otra.getByLabel('Título', { exact: true })).toBeVisible();
  await otra.goto('/panel/mas/seguridad/');
  await expect(otra.getByRole('heading', { name: 'Quién puede entrar' })).toHaveCount(0);

  // Sacarle el acceso cierra su panel en el momento, y se puede deshacer.
  await page.reload();
  await page.getByRole('button', { name: 'Sacarle el acceso a Tomás Soporte' }).click();
  await expect(aviso(page)).toContainText('Tomás Soporte ya no puede entrar.');
  await otra.goto('/panel/trabajos/');
  await expect(otra).toHaveURL(/\/panel\/ingresar\/$/);
  await contexto.close();
});

test('si la sesión se cierra a mitad de un texto, lo dice y no se pierde', async ({ browser }) => {
  const contexto = await browser.newContext({ ...CELULAR, storageState: undefined });
  const page = await contexto.newPage();
  await entrar(page, 'jenny@example.com');
  await page.goto('/panel/mas/textos/contacto/');
  await contexto.clearCookies();
  await page.getByLabel('Texto debajo del título').fill('Esto no se tiene que perder.');
  await expect(page.getByText('Se cerró tu sesión. Lo que escribiste quedó en este celular.')).toBeVisible();
  // Después de entrar vuelve a la misma pantalla, y ahí está lo que había escrito.
  await page.getByRole('button', { name: 'Volver a entrar' }).click();
  await entrar(page, 'jenny@example.com', 'jenny', { yaEsta: true, llegaA: /^Contacto$/ });
  await expect(page).toHaveURL(/\/panel\/mas\/textos\/contacto\/$/);
  await page.getByRole('button', { name: 'Recuperarlo' }).click();
  await expect(page.getByLabel('Texto debajo del título')).toHaveValue('Esto no se tiene que perder.');
  await page.getByRole('button', { name: 'Descartar los cambios sin publicar' }).click();
  await contexto.close();
});

test('cambiar la contraseña cierra las otras sesiones', async ({ page, browser }) => {
  const contexto = await browser.newContext({ ...CELULAR, storageState: undefined });
  const otra = await contexto.newPage();
  await entrar(otra, 'jenny@example.com');
  await page.goto('/panel/mas/seguridad/');
  await page.getByRole('button', { name: 'Cambiar la contraseña' }).click();
  const hoja = page.getByRole('dialog');
  await hoja.getByLabel('La de ahora', { exact: true }).fill('no era esta');
  await hoja.getByLabel('La nueva', { exact: true }).fill('una taza verde sobre la mesa');
  await hoja.getByRole('button', { name: 'Cambiar', exact: true }).click();
  await expect(hoja.getByText('La contraseña actual no coincide.')).toBeVisible();
  await hoja.getByLabel('La de ahora', { exact: true }).fill(CONTRASENA);
  await hoja.getByRole('button', { name: 'Cambiar', exact: true }).click();
  await expect(aviso(page)).toContainText('Contraseña cambiada. Se cerraron tus otras sesiones.');
  await otra.goto('/panel/');
  await expect(otra).toHaveURL(/\/panel\/ingresar\/$/);
  await expect(page.getByRole('heading', { name: 'Seguridad' })).toBeVisible();
  await contexto.close();
});
