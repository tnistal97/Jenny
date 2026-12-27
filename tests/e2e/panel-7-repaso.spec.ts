// Todas las pantallas, en el celular y en la computadora: se miran, se miden y se revisan con axe. Deja las
// capturas en .playwright/capturas.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { CELULAR, SESION } from '../../playwright.panel.config';
import { addDays, addMonths, monthOf, today } from '../../src/lib/fechas';
import { CAPTURAS, expect, sql, test } from './panel/ayudas';

const AXE = readFileSync(resolve(import.meta.dirname, '../../node_modules/axe-core/axe.min.js'), 'utf8');
interface Hallazgo { id: string; impact: string; nodes: Array<{ html: string; failureSummary: string }> }

async function conAxe(page: Page): Promise<string[]> {
  await page.evaluate(AXE);
  const r = (await page.evaluate(() => (window as unknown as { axe: { run: (n: Document, o: object) => Promise<{ violations: unknown[] }> } }).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'] }))) as { violations: Hallazgo[] };
  return r.violations.flatMap((v) => v.nodes.map((n) => `${v.id} (${v.impact}): ${n.html.slice(0, 160)} → ${n.failureSummary.split('\n')[1]?.trim()}`));
}
/** Lo que axe no mira: que nada se salga del ancho, que se pueda tocar con el pulgar y que el iPhone no haga zoom. */
const medir = (page: Page, tactil: boolean) => page.evaluate((conPulgar) => {
  const quejas: string[] = [];
  const nombre = (e: Element) => `<${e.tagName.toLowerCase()} class="${e.className}"> «${(e.textContent ?? '').trim().slice(0, 40)}»`;
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) quejas.push(`La página se desliza de costado: ${document.documentElement.scrollWidth} px`);
  if (!conPulgar) return quejas;
  for (const e of document.querySelectorAll<HTMLElement>('input, textarea, select')) {
    if (e.offsetParent && !/checkbox|radio|range|file|color/.test((e as HTMLInputElement).type) && Number.parseFloat(getComputedStyle(e).fontSize) < 16) quejas.push(`Letra chica en un campo: ${nombre(e)}`);
  }
  for (const e of document.querySelectorAll<HTMLElement>('a[href], button, summary, label.ficha, label.opcion, label.interruptor, label.boton, select, input:not([type=checkbox]):not([type=radio]):not([type=file])')) {
    const r = e.getBoundingClientRect();
    // Un enlace adentro de una oración sigue el alto del renglón.
    if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || r.width === 0 || e.matches('.saltar, .enlinea, p a, .nota a') || e.closest('details:not([open]) > :not(summary)')) continue;
    if (r.height < 43.5 || r.width < 43.5) quejas.push(`Difícil de tocar (${Math.round(r.width)} × ${Math.round(r.height)}): ${nombre(e)}`);
  }
  return quejas;
}, tactil);

const uno = async (consulta: string) => (await sql<{ id: string }>(consulta))[0]!.id;
async function pantallas(): Promise<Array<[nombre: string, ruta: string]>> {
  const doc = (kind: string) => uno(`select id from documents where kind = '${kind}' and archived_at is null order by position limit 1`);
  const mes = addMonths(monthOf(today()), 1);
  return [
    ['inicio', '/panel/'], ['consultas', '/panel/consultas/'], ['consulta', `/panel/consultas/${await uno("select id from inquiries where contact_name = 'Lucía Muestra'")}/`], ['consulta-nueva', '/panel/consultas/nueva/'],
    ['trabajos', '/panel/trabajos/'], ['trabajo', `/panel/trabajos/${await uno("select id from documents where key = 'sombra-lila-metalizada'")}/`], ['trabajo-nuevo', `/panel/trabajos/${await uno("select id from documents where key = 'muestra-vacia'")}/`],
    ['fotos', '/panel/fotos/'], ['foto', `/panel/fotos/${await uno("select id from photos where source_url like '%DZ8WoezCRbu%'")}/`],
    ['mas', '/panel/mas/'], ['textos', '/panel/mas/textos/'], ['texto-inicio', '/panel/mas/textos/inicio/'], ['texto-sobre-jenny', '/panel/mas/textos/sobre-jenny/'],
    ['servicios', '/panel/mas/servicios/'], ['servicio', `/panel/mas/servicios/${await doc('servicio')}/`], ['preguntas', '/panel/mas/preguntas/'], ['pregunta', `/panel/mas/preguntas/${await doc('pregunta')}/`],
    ['categorias', '/panel/mas/categorias/'], ['categoria', `/panel/mas/categorias/${await doc('categoria')}/`], ['testimonios', '/panel/mas/testimonios/'], ['testimonio', `/panel/mas/testimonios/${await doc('testimonio')}/`], ['instagram', '/panel/mas/instagram/'], ['publicacion', `/panel/mas/instagram/${await doc('publicacion')}/`],
    ['ajustes', '/panel/mas/ajustes/'], ['ajustes-contacto', '/panel/mas/ajustes/contacto/'], ['ajustes-zona', '/panel/mas/ajustes/zona/'], ['ajustes-modulos', '/panel/mas/ajustes/modulos/'], ['ajustes-calendario', '/panel/mas/ajustes/calendario/'], ['ajustes-sitio', '/panel/mas/ajustes/sitio/'], ['ajustes-medicion', '/panel/mas/ajustes/medicion/'],
    ['agenda', `/panel/agenda/?mes=${mes}`], ['agenda-anotar', '/panel/agenda/nuevo/'], ['seguridad', '/panel/mas/seguridad/'], ['copias', '/panel/mas/copias/'], ['avisos', '/panel/mas/avisos/'], ['carga-hecha', '/panel/carga/'], ['no-esta', '/panel/esto-no-existe/'],
  ];
}

test.beforeAll(async ({ request }, info) => {
  const origin = info.project.use.baseURL!;
  await sql('delete from rate_limits');
  // Algo para ver en cada pantalla: consultas ficticias, un trabajo a medio cargar y la agenda con movimiento.
  const manda = (d: object) => request.post('/api/consultas/', { headers: { origin }, data: { startedAt: Date.now() - 30_000, page: '/producciones/', ...d } });
  await manda({ kind: 'produccion', type: 'editorial', services: ['makeup', 'brows'], date: addDays(today(), 24), location: 'Estudio en Palermo', people: '3', duration: 'jornada', name: 'Lucía Muestra', company: 'Estudio Ejemplo', email: 'muestra@example.com', phone: '11 15 2233-4400', detail: 'Dos looks por modelo, uno de día y uno de noche.\nEl peinado lo hace otra persona.', reference: 'Lila metalizado' });
  await manda({ kind: 'clienta', services: ['makeup', 'hair'], date: addDays(today(), 12), zone: 'Caballito', name: 'Lucía Muestra', contact: '11 6677 8800', detail: 'Es un civil al mediodía, algo natural.' });
  await sql(`insert into documents (kind, key, position, draft) values ('proyecto', 'muestra-vacia', 999, '{}'), ('publicacion', 'muestra', 1, '{"url": "https://www.instagram.com/p/DXSTujlltiP/", "caption": "Cejas de cerca"}'),
    ('testimonio', 'muestra', 1, '{"author": "Persona Ficticia", "text": "Me encantó cómo quedó.", "role": "Civil en Caballito"}') on conflict do nothing`);
  await sql(`update documents set draft = jsonb_set(draft, '{values,agenda}', 'true'), published = jsonb_set(published, '{values,agenda}', 'true') where kind = 'ajuste' and key = 'modulos'`);
  // Si una prueba falla, esto se vuelve a correr: no tiene que chocar con lo que ya dejó.
  await sql("delete from bookings where title in ('Editorial · Estudio Ejemplo', 'Civil · Lucía Muestra')");
  await sql("delete from time_blocks where reason = 'Vacaciones'");
  const mes = addMonths(monthOf(today()), 1);
  await sql("insert into bookings (title, status, starts_at, ends_at, location) values ('Editorial · Estudio Ejemplo', 'confirmada', $1, $2, 'Palermo'), ('Civil · Lucía Muestra', 'tentativa', $3, $4, 'Caballito')", [`${mes}-12T11:00:00Z`, `${mes}-12T21:00:00Z`, `${mes}-20T13:00:00Z`, `${mes}-20T15:30:00Z`]);
  await sql('insert into time_blocks (starts_at, ends_at, reason) values ($1, $2, $3)', [`${mes}-24T03:00:00Z`, `${mes}-28T03:00:00Z`, 'Vacaciones']);
  for (const [tipo, desde, origen, veces] of [['whatsapp_click', '/maquillaje/', 'instagram', 7], ['whatsapp_click', '/portfolio/sombra-lila-metalizada/', 'google_organico', 4], ['formulario_inicio', '/producciones/', 'directo', 3]] as const) {
    await sql('insert into site_events (type, path, source) select $1::site_event_type, $2, $3::source_channel from generate_series(1, $4::int)', [tipo, desde, origen, veces]);
  }
});

for (const [equipo, opciones] of [['celular', { ...CELULAR }], ['computadora', { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 }]] as const) {
  test(`cada pantalla en ${equipo}: sin fallas de accesibilidad, sin desbordes y con lugar para el dedo`, async ({ browser }) => {
    test.setTimeout(300_000);
    const contexto = await browser.newContext({ ...opciones, storageState: SESION, reducedMotion: 'reduce' });
    const page = await contexto.newPage();
    const csp: string[] = [];
    page.on('console', (m) => { if (/content security policy|refused to/i.test(m.text())) csp.push(m.text()); });
    for (const [nombre, ruta] of await pantallas()) {
      await test.step(nombre, async () => {
        await page.goto(ruta, { waitUntil: 'networkidle' });
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await page.screenshot({ path: `${CAPTURAS}/${equipo}-${nombre}.png` });
        // Con todo desplegado: lo que está cerrado también tiene que estar bien.
        await page.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
        expect.soft(await conAxe(page), `${nombre}: axe`).toEqual([]);
        expect.soft(await medir(page, equipo === 'celular'), `${nombre}: medidas`).toEqual([]);
      });
    }
    expect(csp).toEqual([]);
    await contexto.close();
  });
}

test('las hojas que suben también pasan axe', async ({ page }) => {
  test.setTimeout(120_000);
  const abrir: Array<[nombre: string, ruta: string, boton: string | RegExp]> = [
    ['presupuesto', `/panel/consultas/${await uno("select id from inquiries where contact_name = 'Lucía Muestra'")}/`, 'Armar presupuesto'],
    ['confirmar', `/panel/consultas/${await uno("select id from inquiries where contact_name = 'Lucía Muestra'")}/`, 'Confirmar'],
    ['corregir-datos', `/panel/consultas/${await uno("select id from inquiries where contact_name = 'Lucía Muestra'")}/`, 'Corregir los datos'],
    ['borrar-datos', `/panel/consultas/${await uno("select id from inquiries where contact_name = 'Lucía Muestra'")}/`, 'Borrar los datos de esta persona'],
    ['retirar', `/panel/fotos/${await uno("select id from photos where source_url like '%DZ8WoezCRbu%'")}/`, 'Retirar ya'],
    ['acercamiento', `/panel/fotos/${await uno("select id from photos where source_url like '%DZ8WoezCRbu%'")}/`, 'Nuevo acercamiento'],
    ['pedir-permiso', `/panel/fotos/${await uno("select id from photos where source_url like '%DZ8WoezCRbu%'")}/`, 'Pedir permiso por WhatsApp'],
    ['foto-del-trabajo', `/panel/trabajos/${await uno("select id from documents where key = 'sombra-lila-metalizada'")}/`, /^Foto 1 de 1/],
    ['falta-para-publicar', `/panel/trabajos/${await uno("select id from documents where key = 'muestra-vacia'")}/`, /cosas para publicar/],
    ['elegir-foto', '/panel/mas/textos/inicio/', 'Cambiar: Foto de portada'],
    ['sumar-persona', '/panel/mas/seguridad/', 'Sumar a alguien'],
  ];
  for (const [nombre, ruta, boton] of abrir) {
    await test.step(nombre, async () => {
      await page.goto(ruta, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: boton }).first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${CAPTURAS}/celular-hoja-${nombre}.png` });
      expect.soft(await conAxe(page), `${nombre}: axe`).toEqual([]);
      expect.soft(await medir(page, true), `${nombre}: medidas`).toEqual([]);
      // Escape la cierra y el foco vuelve al botón que la abrió.
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('button', { name: boton }).first()).toBeFocused();
    });
  }
});

test('las pantallas de ingreso', async ({ browser }) => {
  const contexto = await browser.newContext({ ...CELULAR, storageState: undefined });
  const page = await contexto.newPage();
  for (const [nombre, ruta] of [['ingresar', '/panel/ingresar/'], ['invitacion', '/panel/invitacion/']] as const) {
    await page.goto(ruta, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${CAPTURAS}/celular-${nombre}.png` });
    expect.soft(await conAxe(page), `${nombre}: axe`).toEqual([]);
    expect.soft(await medir(page, true), `${nombre}: medidas`).toEqual([]);
  }
  await contexto.close();
});
