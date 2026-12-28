import { expect, type Page, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import datos from '../../contenido/proyectos.json' with { type: 'json' };

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const trabajos = datos.proyectos.filter((p) => p.respaldo !== 'ninguno').map((p) => p.slug);
const PAGINAS = ['/', '/portfolio/', '/servicios/', '/maquillaje/', '/producciones/', '/sobre-jenny/', '/contacto/', '/privacidad/', `/portfolio/${trabajos[0]}/`, `/portfolio/${trabajos[2]}/`];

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
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } scrollTo(0, 0); });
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

// La letra altísima trae una caja invisible mucho más alta que su tinta, y en cuatro páginas tapaba la cabecera.
test('nada tapa a un enlace, un botón ni un campo: reciben el puntero en el centro y en las cuatro esquinas', async ({ page }) => {
  test.setTimeout(120_000);
  const anchos = page.viewportSize()!.width < 900 ? [360, 390] : [1024, 1280, 1440, 1920];
  for (const width of anchos) {
    await page.setViewportSize({ width, height: width < 900 ? 664 : 900 });
    for (const ruta of [...PAGINAS, '/no-existe/']) {
      await page.goto(ruta);
      await page.evaluate(() => document.fonts.ready);
      const tapados = await page.evaluate(() => {
        // La barra fija del celular es la única que va por encima, a propósito.
        document.querySelector<HTMLElement>('[data-barra]')!.style.display = 'none';
        const mal: string[] = [];
        const controles = [...document.querySelectorAll<HTMLElement>('a[href], button, summary, input:not([type=hidden]), textarea, label')].filter((e) => !e.closest('dialog, .saltar, .trampa, .oculto, [aria-hidden=true]') && e.getClientRects().length > 0);
        for (const e of controles) {
          scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight / 3, behavior: 'instant' });
          const r = e.getClientRects()[0]!;
          if (r.width < 2 || r.height > innerHeight * 0.6) continue;
          const d = Math.min(3, r.height / 4);
          for (const [x, y] of [[(r.left + r.right) / 2, (r.top + r.bottom) / 2], [r.left + d, r.top + d], [r.right - d, r.top + d], [r.left + d, r.bottom - d], [r.right - d, r.bottom - d]] as const) {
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

test('en la primera pantalla de Inicio se leen el oficio y la ciudad, y hay trabajos y contacto a la vista', async ({ page }) => {
  await page.goto('/');
  const alto = page.viewportSize()!.height;
  for (const [que, donde] of [['trabajos', page.locator('a[href*="/portfolio/"]')], ['contacto', page.locator('a[href*="wa.me"], a[href*="/contacto/"], a[href*="ig.me"]')], ['ciudad', page.getByText(/Buenos Aires/)]] as const) {
    const cajas = await donde.evaluateAll((es) => es.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => r.bottom));
    expect(Math.min(...cajas), que).toBeLessThanOrEqual(alto);
  }
  await expect(page.getByText(/Maquillaje:? (de )?Jenny Rojas/i).first()).toBeVisible();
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
  for (const ruta of ['/admin/', '/no-existe/', '/portfolio/no-existe/', '/images/portfolio/editorial/editorial-glow.jpg']) expect((await request.get(ruta)).status(), ruta).toBe(404);
});

test('el visor se abre, avanza con el teclado, se cierra con Atrás y devuelve el foco', async ({ page }) => {
  await page.goto(`/portfolio/${trabajos[2]}/`);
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
  expect(page.url()).toContain(trabajos[2]);
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.visor !== undefined)).toBe(true);
});

test('acercar una foto deja la cara a la vista, y desde ahí se llega a los dos bordes', async ({ page }) => {
  await page.goto(`/portfolio/${trabajos[0]}/`);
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
  await page.goto('/portfolio/');
  const enLista = await nombres();
  await page.goto(`/portfolio/${trabajos[0]}/`);
  expect(await nombres()).toContain(enLista[0]);
});

test('en el celular, la barra fija no tapa lo que tiene el foco del teclado', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 900, 'la acción fija es del celular');
  for (const ruta of ['/', '/portfolio/', `/portfolio/${trabajos[0]}/`]) {
    await page.goto(ruta);
    const tapados: string[] = [];
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press('Tab');
      const malo = await page.evaluate(() => {
        const e = document.activeElement!, barra = document.querySelector('[data-barra]')!;
        if (e === document.body || barra.contains(e) || getComputedStyle(barra).visibility === 'hidden') return '';
        const [a, b] = [e.getBoundingClientRect(), barra.getBoundingClientRect()];
        return a.height > 0 && a.top >= b.top && a.top < b.bottom ? e.textContent!.trim().slice(0, 40) : '';
      });
      if (malo) tapados.push(malo);
    }
    expect(tapados, ruta).toEqual([]);
  }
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
  await page.goto(`/producciones/?trabajo=${trabajos[0]}#pedido`);
  const form = page.locator('form.form-pedido');
  await expect(form.locator('.form-referencia')).toContainText('Lila metalizado');
  await form.getByLabel('Ubicación').fill('Palermo');
  await form.locator('button[type=submit]').click();
  await expect(form.locator('.form-errores')).toBeFocused();
  await expect(form.locator('.form-errores li')).toHaveCount(5);
  await form.locator('.form-errores a').first().click();
  await expect(form.locator('[name=type]').first()).toBeFocused();
  await form.getByText('Editorial', { exact: true }).click();
  await form.locator('label.opcion', { hasText: /^Maquillaje$/ }).click();
  await form.getByText('Todavía no está definida', { exact: true }).click();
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
  const escrito = 'Hola Jenny, soy Lucía. Estoy armando una editorial: más o menos en marzo, en Palermo, maquillaje. Me gustó «Lila metalizado». Mi mail es lucia@example.com. ¿Podés? (web: producciones)';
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
  // El primer trabajo busca producciones: igual lo ve una clienta.
  await page.goto(`/portfolio/${trabajos[0]}/`);
  expect(texto((await page.locator('.ficha').getByRole('link', { name: 'Es para mí: escribile por WhatsApp' }).getAttribute('href'))!)).toContain('vi «Lila metalizado» en tu web');
  await page.goto(`/contacto/?trabajo=${trabajos[0]}`);
  const carta = page.locator('form.form-consulta');
  await expect(carta).toContainText('en la línea de «Lila metalizado»');
  await carta.locator('[name=zone]').fill('San Isidro, zona norte del Gran Buenos Aires');
  expect(await carta.evaluate((f) => Math.max(...[...f.querySelectorAll('input, button, p')].map((e) => e.getBoundingClientRect().right)) - innerWidth), 'un lugar largo no ensancha la carta').toBeLessThanOrEqual(0);
  await carta.locator('button[type=submit]').click();
  await expect(page.locator('.form-listo blockquote')).toContainText('en la línea de «Lila metalizado».');
  await page.getByRole('button', { name: 'Volver a la consulta' }).click();
  await carta.getByRole('button', { name: 'quitar' }).click();
  await expect(carta).not.toContainText('Lila metalizado');
  // Desde un servicio sin página propia se le escribe directo; la carta también lo entiende, con el casillero ya marcado.
  await page.goto('/servicios/');
  expect(texto((await page.getByRole('link', { name: 'Consultar por cejas' }).getAttribute('href'))!)).toMatch(/cejas/);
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
  await menu.getByRole('link', { name: 'Producciones' }).click();
  await page.waitForURL('**/producciones/');
});

test('en el celular siempre hay una manera de escribirle a la vista, y nunca dos', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 900, 'la acción fija es del celular');
  for (const ruta of PAGINAS) {
    await page.goto(ruta);
    // En cada tramo de la página: o la acción fija, o un contacto propio de la página.
    const huecos = await page.evaluate(async () => {
      const barra = document.querySelector<HTMLElement>('[data-barra]')!;
      const mal: string[] = [];
      for (let y = 0; y <= document.documentElement.scrollHeight - innerHeight; y += innerHeight / 2) {
        scrollTo(0, y); await new Promise((r) => setTimeout(r, 90));
        const fija = getComputedStyle(barra).visibility === 'visible';
        const propio = [...document.querySelectorAll('[data-contacto], form.form')].some((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight - 8; });
        if (fija === propio) mal.push(`${Math.round(y)}: ${fija ? 'dos' : 'ninguna'}`);
      }
      return mal;
    });
    expect(huecos, ruta).toEqual([]);
  }
});

test('los trabajos se miran enteros o por rasgo, cada vista tiene su dirección y Atrás funciona', async ({ page }) => {
  await page.goto('/portfolio/');
  await expect(page.locator('#enteros')).toBeVisible();
  await expect(page.locator('#labios')).toBeHidden();
  await page.locator('.vistas').getByText('Labios').click();
  await expect(page.locator('#labios')).toBeVisible();
  await expect(page.locator('#enteros')).toBeHidden();
  await expect(page.locator('.vistas [aria-current]')).toHaveText('Labios');
  expect(await page.locator('#labios .pieza').count()).toBe(trabajos.length);
  await page.goBack();
  await expect(page.locator('#enteros')).toBeVisible();
  await page.goto('/portfolio/#ojos');
  await expect(page.locator('#ojos')).toBeVisible();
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
