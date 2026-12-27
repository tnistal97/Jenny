// Mira las propuestas como las ve una persona y mide lo que se puede medir.
//
//   node scripts/mirar.mjs --letra a [--paginas inicio,portfolio] [--pantallas iphone,escritorio] [--url http://localhost:4400] [--salida carpeta]
//
// Deja capturas de la primera pantalla y de la página entera, y escribe los problemas en la consola.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const aqui = dirname(fileURLToPath(import.meta.url));
const letra = arg('letra', 'a');
const url = arg('url', 'http://localhost:4400');
const salida = arg('salida', join('/tmp/claude-0/s/582271660321/scratchpad/mirar', letra));
const PAGINAS = {
  inicio: 'index.html', portfolio: 'portfolio.html', trabajo: 'portfolio/sombra-lila-metalizada.html', serie: 'portfolio/labio-coral-a-pincel.html', ficha: 'portfolio/piel-satinada.html',
  cejas: 'portfolio/cejas-hacia-arriba.html', noche: 'portfolio/labio-cacao-de-noche.html', ladrillo: 'portfolio/labio-rosa-ladrillo.html', rubor: 'portfolio/rubor-alto-y-linea-corta.html',
  maquillaje: 'maquillaje.html', producciones: 'producciones.html', sobre: 'sobre-jenny.html', contacto: 'contacto.html', privacidad: 'privacidad.html',
};
const PANTALLAS = { escritorio: [1440, 900], notebook: [1280, 720], tableta: [820, 1106], iphone: [390, 664], android: [360, 640], ancha: [1920, 1080] };
const paginas = arg('paginas', Object.keys(PAGINAS).join(',')).split(',');
const pantallas = arg('pantallas', 'escritorio,iphone').split(',');
const escala = Number(arg('escala', '1'));
const axe = readFileSync(join(aqui, '../node_modules/axe-core/axe.min.js'), 'utf8');
// Nadie confirmó estos créditos: no pueden aparecer en ninguna propuesta.
const proyectos = JSON.parse(readFileSync(join(aqui, '../../contenido/proyectos.json'), 'utf8')).proyectos;
const nombres = [...new Set(proyectos.flatMap((p) => p.creditos).filter((c) => !c.verificado && c.nombre !== 'Jenny Rojas').flatMap((c) => [c.nombre, c.cuenta?.replace('@', '')]).filter(Boolean))];

mkdirSync(salida, { recursive: true });
const navegador = await chromium.launch();
let total = 0;
for (const pantalla of pantallas) {
  const [width, height] = PANTALLAS[pantalla];
  const celular = width < 500;
  const ctx = await navegador.newContext({ viewport: { width, height }, deviceScaleFactor: escala, isMobile: celular, hasTouch: celular, reducedMotion: 'reduce', locale: 'es-AR' });
  for (const nombre of paginas) {
    const p = await ctx.newPage();
    const malos = [];
    p.on('console', (m) => { if (m.type() === 'error') malos.push(`consola: ${m.text().slice(0, 160)}`); });
    p.on('pageerror', (e) => malos.push(`error: ${e.message.slice(0, 160)}`));
    p.on('response', (r) => { if (r.status() >= 400) malos.push(`${r.status()} ${r.url().replace(url, '')}`); });
    await p.goto(`${url}/${letra}/${PAGINAS[nombre]}`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: join(salida, `${nombre}-${pantalla}.jpg`), type: 'jpeg', quality: 82 });
    // Recorre la página para que carguen las fotos diferidas.
    await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } await Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 4000))]); scrollTo(0, 0); });
    malos.push(...await p.evaluate(({ celular, nombres, nombre }) => {
      const malos = [];
      const visible = (e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && !e.closest('.oculto, .saltar, dialog:not([open])'); };
      const quien = (e) => `<${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''}> ${(e.textContent || e.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}`;
      const raiz = document.documentElement;
      if (raiz.scrollWidth > innerWidth + 1) {
        const ancho = [...document.querySelectorAll('body *')].filter((e) => visible(e) && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[data-desliza]')).slice(0, 4).map(quien);
        malos.push(`se desborda a lo ancho: ${raiz.scrollWidth} px. ${ancho.join(' | ')}`);
      }
      const h1 = [...document.querySelectorAll('h1')].filter((h) => !h.closest('dialog'));
      if (h1.length !== 1) malos.push(`hay ${h1.length} títulos principales`);
      let antes = 0;
      for (const h of document.querySelectorAll('main h1, main h2, main h3, main h4')) { if (h.closest('dialog, [hidden]')) continue; const n = Number(h.tagName[1]); if (antes && n > antes + 1) malos.push(`salta de h${antes} a h${n}: ${quien(h)}`); antes = n; }
      for (const i of document.images) {
        if (!visible(i) || !i.dataset.hasta) continue;
        const r = i.getBoundingClientRect(), [nw, nh] = [Number(i.getAttribute('width')), Number(i.getAttribute('height'))];
        const ancho = Math.max(r.width / nw, r.height / nh) * nw;
        if (ancho > Number(i.dataset.hasta) * 1.35) malos.push(`foto blanda: se muestra a ${Math.round(ancho)} px y rinde hasta ${i.dataset.hasta}. ${quien(i).slice(0, 70)}`);
        if (getComputedStyle(i).objectFit === 'fill' && Math.abs(r.width / r.height - nw / nh) > 0.02 * (nw / nh)) malos.push(`foto deformada: ${quien(i)}`);
      }
      const chicos = new Map();
      const recorrer = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (recorrer.nextNode()) { const n = recorrer.currentNode, e = n.parentElement; if (!n.data.trim() || !e || !visible(e) || e.closest('script, style')) continue; const t = parseFloat(getComputedStyle(e).fontSize); if (t < 14.9) chicos.set(quien(e), t); }
      for (const [q, t] of [...chicos].slice(0, 5)) malos.push(`letra de ${t} px: ${q}`);
      if (celular) for (const e of document.querySelectorAll('a[href], button, input:not([type=checkbox], [type=radio]), select, textarea, .opcion')) {
        if (!visible(e) || e.closest('p, li p, dd')) continue;
        const r = e.getBoundingClientRect();
        if (r.height < 43.5 && r.width > 0) malos.push(`se toca difícil (${Math.round(r.width)} × ${Math.round(r.height)}): ${quien(e)}`);
      }
      if (nombre === 'inicio') {
        const enPantalla = (e) => { const r = e.getBoundingClientRect(); return visible(e) && r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1; };
        if (![...document.querySelectorAll('[data-wa], a[href*="contacto"], form [type=submit]')].some(enPantalla)) malos.push('primera pantalla: no hay forma de contacto a la vista');
        if (![...document.querySelectorAll('a[href*="portfolio"]')].some(enPantalla)) malos.push('primera pantalla: no hay entrada a los trabajos a la vista');
        const leido = [...document.querySelectorAll('body *')].filter((e) => e.childElementCount === 0 && e.textContent.trim() && enPantalla(e)).map((e) => e.textContent).join(' ') + [...document.querySelectorAll('h1, header p, main p')].filter(enPantalla).map((e) => e.textContent).join(' ');
        if (!/buenos\s+aires/i.test(leido) || !/(makeup|maquillaje|maquilladora)/i.test(leido)) malos.push('primera pantalla: no se leen el oficio y la ciudad');
        if (!/maquillaje[^.]{0,20}jenny rojas/i.test(document.querySelector('main')?.textContent ?? '')) malos.push('portada: nada aclara que la persona de la foto no es Jenny (falta «Maquillaje: Jenny Rojas» junto a la foto)');
      }
      const todo = document.documentElement.outerHTML.toLowerCase();
      for (const n of nombres) if (todo.includes(n.toLowerCase())) malos.push(`aparece un crédito sin verificar: ${n}`);
      return malos;
    }, { celular, nombres, nombre }));
    await p.screenshot({ path: join(salida, `${nombre}-${pantalla}-entera.jpg`), type: 'jpeg', quality: 78, fullPage: true });
    await p.addScriptTag({ content: axe });
    const { violations } = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
    for (const v of violations) malos.push(`accesibilidad (${v.impact}) ${v.id}: ${v.nodes.length} × ${v.nodes[0].target.join(' ')} ${(v.nodes[0].any[0]?.message ?? v.help).slice(0, 150)}`);
    total += malos.length;
    console.log(`${malos.length ? '✗' : '✓'} ${nombre} · ${pantalla}${malos.length ? '\n   ' + [...new Set(malos)].join('\n   ') : ''}`);
    await p.close();
  }
  await ctx.close();
}
await navegador.close();
console.log(`\n${total ? `${total} para revisar` : 'Sin problemas'}. Capturas en ${salida}`);
