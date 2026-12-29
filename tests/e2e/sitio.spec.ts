import { expect, type Page, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import datos from '../../contenido/proyectos.json' with { type: 'json' };

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const publicados = datos.proyectos.filter((p) => p.respaldo !== 'ninguno');
const trabajos = publicados.map((p) => p.slug);
/** El de una producción, y uno con acercamientos. */
const SOFI = 'sombra-lila-metalizada', CAMI = 'cejas-hacia-arriba';
const PAGINAS = ['/', '/portfolio/', '/servicios/', '/maquillaje/', '/producciones/', '/sobre-jenny/', '/contacto/', '/privacidad/', '/portfolio/beauty/', `/portfolio/${SOFI}/`, `/portfolio/${CAMI}/`];

/** WhatsApp no se abre de verdad: se anota a dónde iba y la página queda como la encuentra quien vuelve del chat. */
async function sinSalir(page: Page) {
  const chats: string[] = [];
  await page.route('https://wa.me/**', (ruta) => { chats.push(ruta.request().url()); return ruta.fulfill({ status: 204 }); });
  return chats;
}
const NUMERO = '/5491154761017';
const texto = (chat: string) => { const u = new URL(chat); return u.pathname === NUMERO ? u.searchParams.get('text') : `otro número: ${u.pathname}`; };

/** Junta lo que un navegador se queja en silencio: errores, archivos que faltan y violaciones de la política. */
function escuchar(page: Page) {
  const malos: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') malos.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => malos.push(e.message.slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400) malos.push(`${r.status()} ${r.url()}`); });
  return malos;
}

for (const ruta of PAGINAS) {
  test(`${ruta} se ve entera, sin errores y es accesible`, async ({ page }) => {
    const malos = escuchar(page);
    const r = await page.goto(ruta);
    expect(r!.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.6) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 40)); } scrollTo({ top: 0, behavior: 'instant' }); });
    await page.addStyleTag({ content: '*, ::before, ::after { transition: none !important; animation: none !important }' });
    expect(await page.locator('[data-aparece]:not([data-visto])').count(), 'algo no apareció').toBe(0);
    // Lo mismo que exige la revisión del sitio publicado (ops/verificar.mjs): si no, la publicación se da vuelta sola.
    expect(((await page.locator('meta[name=description]').getAttribute('content')) ?? '').length).toBeGreaterThanOrEqual(50);
    const { ancho, deformadas, canonica, robots, repetidos } = await page.evaluate(() => ({
      ancho: document.documentElement.scrollWidth - innerWidth,
      deformadas: [...document.images].filter((i) => i.complete && i.naturalWidth && getComputedStyle(i).objectFit === 'fill' && i.width > 0 && Math.abs(i.width / i.height - Number(i.getAttribute('width')) / Number(i.getAttribute('height'))) > 0.03).map((i) => i.src),
      canonica: document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href ?? '',
      robots: document.querySelector<HTMLMetaElement>('meta[name=robots]')?.content ?? '',
      repetidos: [...document.querySelectorAll('[id]')].map((e) => e.id).filter((id, i, t) => t.indexOf(id) !== i),
    }));
    expect(ancho, 'se desborda a lo ancho').toBeLessThanOrEqual(0);
    expect(deformadas).toEqual([]);
    expect(repetidos).toEqual([]);
    expect(new URL(canonica).pathname).toBe(ruta);
    // Fuera de producción nada se indexa.
    expect(robots).toContain('noindex');
    await page.addScriptTag({ content: axe });
    const fallas = await page.evaluate(async () => (await (window as unknown as { axe: { run(c: Document, o: object): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`));
    expect(fallas).toEqual([]);
    expect(malos).toEqual([]);
  });
}

test('nada tapa a un enlace, un botón ni un campo: reciben el puntero en el centro y en las cuatro esquinas', async ({ page }) => {
  test.setTimeout(120_000);
  const anchos = page.viewportSize()!.width < 900 ? [360, 390] : [1024, 1280, 1440, 1920];
  for (const width of anchos) {
    await page.setViewportSize({ width, height: width < 900 ? 664 : 900 });
    for (const ruta of [...PAGINAS, '/no-existe/']) {
      await page.goto(ruta);
      await page.evaluate(() => document.fonts.ready);
      const tapados = await page.evaluate(() => {
        const mal: string[] = [];
        const controles = [...document.querySelectorAll<HTMLElement>('a[href], button, summary, input:not([type=hidden]), textarea, label')].filter((e) => !e.closest('dialog, .saltar, .trampa, .oculto, [aria-hidden=true]') && e.getClientRects().length > 0);
        for (const e of controles) {
          scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight / 3, behavior: 'instant' });
          const r = e.getClientRects()[0]!;
          if (r.width < 2 || r.height > innerHeight * 0.6) continue;
          const d = Math.min(3, r.height / 4);
          // En una píldora o un círculo la esquina no es parte del botón: se prueba donde termina la curva.
          const c = Math.max(d, Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, r.height / 2, r.width / 2));
          for (const [x, y] of [[(r.left + r.right) / 2, (r.top + r.bottom) / 2], [r.left + c, r.top + d], [r.right - c, r.top + d], [r.left + c, r.bottom - d], [r.right - c, r.bottom - d]] as const) {
            if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue;
            const t = document.elementFromPoint(x, y);
            // Vale lo que lleva al mismo control: su etiqueta, o la tarjeta entera cuando el enlace la cubre.
            const suyo = !!t && (e.contains(t) || t.contains(e) && !!t.closest('article, li, label') || !!t.closest('label')?.contains(e));
            if (!suyo) mal.push(`${(e.textContent || e.getAttribute('name') || e.tagName).trim().slice(0, 30)} → ${t ? `${t.tagName}.${t.className}` : 'nada'}`);
          }
        }
        return mal;
      });
      expect(tapados, `${ruta} a ${width} px`).toEqual([]);
    }
  }
});

test('Inicio es la primera versión: la portada con su foto y las nueve partes, en su orden', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Makeup, Hair & Brows.');
  const { width, height } = page.viewportSize()!;
  const foto = (await page.locator('.portada-foto img').boundingBox())!;
  expect(foto.y, 'la foto asoma en la primera pantalla').toBeLessThan(height - 60);
  if (width > 900) expect(foto.width).toBeGreaterThan(width * 0.35);
  await expect(page.locator('.portada').getByRole('link', { name: /Escribime/ })).toBeInViewport();
  expect(await page.locator('main > section').evaluateAll((es) => es.map((e) => e.querySelector('h1, h2')!.textContent))).toEqual([
    'Makeup, Hair & Brows.', 'Looks reales, glow real.', 'Filosofía', 'Hola, soy Jenny.Makeup & brow artist.', 'Servicios — índice', 'Creadoras, figuras y clientas que ya pasaron por mi silla.', 'Voces', '@jennyrojas.makeup', 'Hagamos tu mejor look.',
  ]);
  expect(await page.locator('#portfolio .pieza h3').allTextContents()).toEqual(['Caro Calvagni', 'Sofi Fernández', 'Cami Mayan', 'China Dominicci', 'Glam luminoso']);
  // La identidad: fondo crema y Playfair en los títulos. Ni negro de fondo ni rojo.
  const estilo = await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('h1')!).fontFamily, document.fonts.check('16px "Playfair Display"')]);
  expect(estilo[0]).toBe('rgb(247, 242, 236)'); expect(estilo[1]).toContain('Playfair Display'); expect(estilo[2]).toBe(true);
});

test('el contacto es el de Jenny en todas las páginas', async ({ page }) => {
  for (const ruta of PAGINAS) {
    await page.goto(ruta);
    const chats = await page.locator('a[href*="wa.me/"]').evaluateAll((es) => [...new Set(es.map((e) => new URL((e as HTMLAnchorElement).href).pathname))].filter((x) => x !== '/'));
    expect(chats, ruta).toEqual([NUMERO]);
    await expect(page.locator('footer')).toContainText('+54 9 11 5476-1017');
    expect(await page.locator('a[href^="mailto:"]').evaluateAll((es) => [...new Set(es.map((e) => e.getAttribute('href')))]), ruta).toEqual(['mailto:jennrojas.makeup@gmail.com']);
    await expect(page.locator('footer a[href="https://www.instagram.com/jennyrojas.makeup/"]').first()).toBeAttached();
  }
});

test('las direcciones viejas siguen llevando a algún lado', async ({ page, request }) => {
  const r = await request.get('/images/portfolio/featured/sofi-fernandez.jpg', { maxRedirects: 0 });
  expect(r.status()).toBe(308);
  expect(r.headers().location).toContain('/portfolio/sombra-lila-metalizada/');
  for (const [de, a] of [['/index.html', '/'], ['/portfolio/index.html', '/portfolio/']] as const) {
    const vieja = await request.get(de, { maxRedirects: 0 });
    expect([vieja.status(), new URL(vieja.headers().location ?? '', 'http://x').pathname], de).toEqual([308, a]);
  }
  await page.goto('/portfolio/#proj-pr-sofi');
  await page.waitForURL('**/portfolio/sombra-lila-metalizada/');
  await page.goto('/portfolio/#cat-beauty');
  await page.waitForURL('**/portfolio/beauty/');
  for (const ancla of ['portfolio', 'sobre-mi', 'servicios', 'testimonios', 'instagram']) { await page.goto('about:blank'); await page.goto(`/#${ancla}`); await expect(page.locator(`#${ancla}`)).toBeInViewport(); }
  for (const ruta of ['/admin/', '/no-existe/', '/portfolio/no-existe/', '/images/portfolio/editorial/editorial-glow.jpg']) expect((await request.get(ruta)).status(), ruta).toBe(404);
});

test('el visor se abre, avanza con el teclado, se cierra con Atrás y devuelve el foco', async ({ page }) => {
  await page.goto(`/portfolio/${CAMI}/`);
  const foto = page.locator('a[data-visor]').first();
  await foto.scrollIntoViewIfNeeded();
  await foto.click();
  const visor = page.locator('dialog.visor');
  await expect(visor).toBeVisible();
  await expect(visor.locator('.visor-cuenta')).toHaveText(/^1 de \d/);
  await page.keyboard.press('ArrowRight');
  await expect(visor.locator('.visor-cuenta')).toHaveText(/^2 de \d/);
  await page.goBack();
  await expect(visor).toBeHidden();
  expect(page.url()).toContain(CAMI);
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.visor !== undefined)).toBe(true);
});

test('acercar una foto deja la cara a la vista, y desde ahí se llega a los dos bordes', async ({ page }) => {
  await page.goto(`/portfolio/${SOFI}/`);
  await page.locator('a[data-visor]').first().click();
  await page.locator('.visor-acercar').click();
  const marco = await page.evaluate(() => {
    const m = document.querySelector<HTMLElement>('.visor-cuadro:not([inert]) .visor-marco')!;
    const antes = m.scrollLeft; m.scrollLeft = 0;
    const borde = Math.round(m.querySelector('img')!.getBoundingClientRect().left - m.getBoundingClientRect().left);
    return { centro: (antes + m.clientWidth / 2) / m.scrollWidth, borde };
  });
  expect(marco.centro).toBeCloseTo(0.5, 1);
  expect(marco.borde, 'a la izquierda queda foto que no se alcanza').toBe(0);
});

// Un nombre repetido en la misma página anula la transición entera, sin avisar.
test('al entrar a un trabajo su foto pasa a la ficha: un solo nombre por trabajo en cada página', async ({ page }) => {
  const nombres = () => page.evaluate(() => [...document.querySelectorAll('body *')].map((e) => getComputedStyle(e).getPropertyValue('view-transition-name')).filter((n) => n && n !== 'none'));
  for (const ruta of [...PAGINAS]) { await page.goto(ruta); const n = await nombres(); expect(new Set(n).size, ruta).toBe(n.length); }
  await page.goto('/');
  const enLista = await nombres();
  await page.goto(`/portfolio/${trabajos[0]}/`);
  expect(await nombres()).toContain(enLista[0]);
});

test('una consulta sin completar nada abre igual el chat de Jenny, con un mensaje que se puede mandar', async ({ page }) => {
  const chats = await sinSalir(page);
  await page.goto('/contacto/');
  await page.locator('form.form-consulta button[type=submit]').click();
  const mensaje = /^Hola Jenny, vengo de tu web\. Te quiero hacer una consulta\. ¿Cómo trabajás y cuánto sale\? \(web: contacto/;
  await expect.poll(() => chats.map(texto)).toEqual([expect.stringMatching(mensaje)]);
  // Al volver, el mensaje sigue ahí por si el chat no se abrió.
  const listo = page.locator('.form-listo');
  await expect(listo.locator('blockquote')).toHaveText(mensaje);
  expect(texto((await listo.getByRole('link', { name: 'Abrir WhatsApp' }).getAttribute('href'))!)).toMatch(mensaje);
});

test('el pedido marca lo que falta junto a cada campo, no pierde nada y no promete haber llegado', async ({ page }) => {
  await page.goto(`/producciones/?trabajo=${SOFI}#pedido`);
  const form = page.locator('form.form-pedido');
  await expect(form.locator('.form-referencia')).toContainText('Sofi Fernández');
  await form.getByLabel('Ubicación').fill('Palermo');
  await form.locator('button[type=submit]').click();
  await expect(form.locator('.form-errores')).toBeFocused();
  await expect(form.locator('.form-errores li')).toHaveCount(5);
  await form.locator('.form-errores a').first().click();
  await expect(form.locator('[name=type]').first()).toBeFocused();
  await form.locator('label.opcion', { hasText: /^Editorial$/ }).click();
  await form.locator('label.opcion', { hasText: /^Maquillaje$/ }).click();
  await form.locator('label.opcion', { hasText: 'Todavía no está definida' }).click();
  await form.getByLabel('¿Más o menos cuándo?').fill('en marzo');
  await form.getByLabel(/^Tu nombre/).fill('Lucía');
  // Un WhatsApp resuelve la falta de email: el error se va aunque se haya completado el otro campo.
  await expect(form.locator('#pedido-email-error')).not.toBeEmpty();
  await form.getByLabel(/^WhatsApp/).fill('11 5555 0000');
  await expect(form.locator('#pedido-email-error')).toBeEmpty();
  await form.getByLabel(/^WhatsApp/).fill('');
  await form.getByLabel(/^Email/).fill('lucia@');
  await form.locator('button[type=submit]').click();
  await expect(form.locator('#pedido-email-error')).toContainText('Al email le falta una parte');
  await expect(form.getByLabel(/^Email/)).toBeFocused();
  await form.getByLabel(/^Email/).fill('lucia@example.com');
  await form.locator('button[type=submit]').click();
  const listo = page.locator('.form-listo');
  await expect(listo).toBeFocused();
  await expect(listo).toContainText('Falta mandarlo');
  await expect(listo).not.toContainText('Recibimos');
  const escrito = 'Hola Jenny, soy Lucía. Estoy armando una editorial: más o menos en marzo, en Palermo, maquillaje. Me gustó «Sofi Fernández». Mi mail es lucia@example.com. ¿Podés? (web: producciones)';
  await expect(listo.locator('blockquote')).toHaveText(escrito);
  expect(texto((await listo.getByRole('link', { name: 'Mandarlo por WhatsApp' }).getAttribute('href'))!)).toBe(escrito);
  // Con el brief entero pegado, lo que falta hacer sigue a la vista: quien no ve el botón cree que ya lo envió.
  await page.getByRole('button', { name: 'Corregir el pedido' }).click();
  await form.getByLabel('Información adicional').fill('Tres looks por modelo, con cambio de pelo entre el segundo y el tercero. '.repeat(20));
  await form.locator('button[type=submit]').click();
  await expect(listo.getByRole('heading')).toBeInViewport();
  await expect(listo.getByRole('link', { name: 'Mandarlo por WhatsApp' })).toBeInViewport();
  await listo.getByRole('button', { name: 'Ver entero' }).click();
  await expect(listo.locator('blockquote')).toContainText('Mi mail es lucia@example.com');
});

test('desde cualquier trabajo se le puede escribir a Jenny, y el mensaje ya nombra lo que miraba', async ({ page }) => {
  await sinSalir(page);
  await page.goto(`/portfolio/${SOFI}/`);
  expect(texto((await page.locator('.ficha').getByRole('link', { name: 'Quiero un look así' }).getAttribute('href'))!)).toContain('Vi «Sofi Fernández» en tu portfolio');
  await expect(page.locator('.ficha').getByRole('link', { name: 'Es para una producción' })).toHaveAttribute('href', `/producciones/?trabajo=${SOFI}#pedido`);
  await page.goto(`/contacto/?trabajo=${SOFI}`);
  const carta = page.locator('form.form-consulta');
  await expect(carta).toContainText('en la línea de «Sofi Fernández»');
  await carta.locator('[name=zone]').fill('San Isidro, zona norte del Gran Buenos Aires');
  expect(await carta.evaluate((f) => Math.max(...[...f.querySelectorAll('input, button, p')].map((e) => e.getBoundingClientRect().right)) - innerWidth), 'un lugar largo no ensancha la carta').toBeLessThanOrEqual(0);
  await carta.locator('button[type=submit]').click();
  await expect(page.locator('.form-listo blockquote')).toContainText('en la línea de «Sofi Fernández».');
  await page.getByRole('button', { name: 'Volver a la consulta' }).click();
  await carta.getByRole('button', { name: 'quitar' }).click();
  await expect(carta).not.toContainText('Sofi Fernández');
  // Desde un servicio sin página propia se le escribe directo; la carta también lo entiende, con el casillero ya marcado.
  await page.goto('/servicios/');
  expect(texto((await page.getByRole('link', { name: 'Consultar por brows' }).getAttribute('href'))!)).toMatch(/cejas/);
  await page.goto('/contacto/?servicio=cejas');
  await expect(page.locator('form.form-consulta [name=services][value=brows]')).toBeChecked();
});

test('el menú del celular se abre, se cierra con Atrás y con Escape, y devuelve el foco', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 900, 'en escritorio el menú está a la vista');
  await page.goto('/portfolio/');
  const abre = page.locator('.cabeza [data-abre]');
  const menu = page.locator('dialog.menu');
  await abre.click();
  await expect(menu).toBeVisible();
  await page.goBack();
  await expect(menu).toBeHidden();
  expect(page.url()).toContain('/portfolio/');
  await abre.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(abre).toBeFocused();
  await abre.click();
  await menu.getByRole('link', { name: 'Contacto' }).click();
  await page.waitForURL('**/contacto/');
});

test('el portfolio se recorre por categoría, cada una tiene su dirección y Atrás funciona', async ({ page }) => {
  await page.goto('/portfolio/');
  await expect(page.locator('.categoria h2')).toHaveText(['Beauty', 'Editorial', 'Social', 'Hair', 'Brows']);
  await page.locator('.filtros').getByRole('link', { name: 'Beauty' }).click();
  await page.waitForURL('**/portfolio/beauty/');
  await expect(page.locator('.tarjeta h2')).toHaveText(['Glam luminoso', 'Soft glam', 'Nude glow']);
  await expect(page.locator('.filtros [aria-current]')).toHaveText('Beauty');
  await page.locator('.tarjeta').first().click();
  await expect(page.locator('h1')).toHaveText('Glam luminoso');
  await page.goBack();
  await expect(page.locator('h1')).toHaveText('Beauty');
});

test('la consulta es una carta: la fecha cambia la pregunta final y una fecha pasada se avisa', async ({ page }) => {
  await sinSalir(page);
  await page.goto('/maquillaje/');
  const form = page.locator('form.form-consulta');
  await expect(form.locator('[name=services][value=makeup]')).toBeChecked();
  await expect(form.locator('.frase-cierre')).toHaveText('¿Cómo trabajás y cuánto sale?');
  await form.locator('[name=date]').fill('2020-01-02');
  await expect(form.locator('.frase-cierre')).toHaveText('¿Podés ese día?');
  await expect(form.locator('.aviso')).toContainText('ya pasó');
  await form.locator('[name=name]').fill('Lucía');
  await form.locator('[name=zone]').fill('Palermo');
  await form.locator('[name=date]').fill('');
  await form.locator('button[type=submit]').click();
  await expect(page.locator('.form-listo blockquote')).toHaveText(/^Hola Jenny, soy Lucía\. .*maquillaje.*Palermo.*\(web: maquillaje/);
  await page.getByRole('button', { name: 'Volver a la consulta' }).click();
  await expect(page.locator('form.form-consulta')).toBeVisible();
  // Lo que había escrito sigue ahí.
  await expect(page.locator('form.form-consulta [name=zone]')).toHaveValue('Palermo');
});

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('se ven el título, las fotos, los trabajos y cómo escribirle', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('main img').first()).toBeVisible();
    expect(await page.locator('a[href^="/portfolio/"]').count()).toBeGreaterThan(3);
    // Nada queda escondido esperando un guion que no va a correr.
    for (const e of await page.locator('[data-aparece]').all()) await expect(e).toHaveCSS('opacity', '1');
    await page.goto(`/portfolio/${trabajos[0]}/`);
    expect(await page.locator('a[data-visor]').first().getAttribute('href')).toMatch(/^\/fotos\/.+\.webp$/);
    // Todas las páginas se alcanzan sin abrir el menú.
    for (const r of ['/portfolio/', '/producciones/', '/contacto/', '/privacidad/']) expect(await page.locator(`footer a[href="${r}"]`).count(), r).toBeGreaterThan(0);
  });
});

test('no deja cookies ni pide nada a otros sitios', async ({ page, context }) => {
  const afuera: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost') && !r.url().startsWith('data:')) afuera.push(r.url()); });
  await page.goto('/?utm_source=instagram&fbclid=abc');
  await page.goto('/contacto/');
  expect(await context.cookies()).toEqual([]);
  expect(afuera).toEqual([]);
});
