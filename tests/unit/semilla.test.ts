import { describe, expect, it } from 'vitest';
import datos from '@contenido/proyectos.json';
import textos from '@contenido/textos.json';
import { seedDocuments, seedPhotos, seedSite } from '@/content/semilla';
import { accionDeTrabajo, cartel, entradas, mensajeGeneral, menuCompleto } from '@/components/sitio/navegacion';
import { colaboraciones } from '@/components/sitio/Colaboraciones';
import { CONTENT, photoIdsIn, whatsappSchema } from '@/domain/contenido';
import { buildSite, disclaimerOf, FILTER_MIN_PROJECTS, type ImageView, pageInGoogle, type SourceDocument, wordFrom } from '@/domain/sitio';

const previa = seedSite();
const publico = seedSite('publico');
const enlace = seedSite('enlace');
const salida = JSON.stringify(previa);

/** Dónde cae un punto de la foto entera dentro de un encuadre. Nulo si queda afuera. */
function pointIn(view: Pick<ImageView, 'crop'>, point: { x: number; y: number }) {
  const c = view.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const p = { x: (point.x - c.x) / c.width, y: (point.y - c.y) / c.height };
  return p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 ? p : null;
}

describe('contenido semilla', () => {
  it('cada documento cumple su esquema', () => {
    for (const d of [...seedDocuments(), ...seedDocuments()]) expect(() => CONTENT[d.kind].schema.parse(d.data), `${d.kind}/${d.key}`).not.toThrow();
  });
  it('trae solo los trabajos que alguien acredita a Jenny, cada uno con su foto y sus acercamientos', () => {
    expect(previa.projects.map((p) => p.key)).toEqual(datos.proyectos.filter((p) => p.respaldo !== 'ninguno').map((p) => p.slug));
    expect(previa.projects).toHaveLength(7);
    for (const p of previa.projects) {
      expect(p.crafts, p.key).toEqual(['makeup']);
      expect(p.details.length, p.key).toBeGreaterThan(0);
      for (const d of p.details) expect(d.photo.views[d.view], `${p.key}: ${d.view}`).toBeDefined();
    }
  });
  it('todas las fotos que nombra existen, y las que no se pueden usar no están en ningún lado', () => {
    const existentes = new Set(seedPhotos().map((f) => f.id));
    for (const d of seedDocuments()) for (const id of photoIdsIn(d.data)) expect(existentes.has(id), `${d.kind}/${d.key} pide ${id}`).toBe(true);
    for (const id of ['f01', 'f08', 'f11', 'f12']) expect(existentes.has(id), id).toBe(false);
  });
  it('ningún archivo firma un peinado ajeno, y los encuadres con condición no se generan', () => {
    expect(salida).not.toMatch(/-(pelo|ondas)-\d/);
    for (const f of seedPhotos()) expect(Object.keys(f.views)).not.toContain('pelo');
  });
});

describe('por dónde se le escribe', () => {
  it('son los datos que confirmó el dueño, y ninguno de relleno', () => {
    expect(publico.settings.contacto).toMatchObject({ whatsapp: '5491154761017', email: 'jennrojas.makeup@gmail.com', emailVisible: true, instagram: 'jennyrojas.makeup', tiktok: null });
    expect(JSON.stringify(textos)).not.toMatch(/0000000|@example|@ejemplo/);
  });
});

describe('sin ninguna foto con permiso', () => {
  it('ningún texto ni mensaje dice que hay trabajos para mirar', () => {
    expect(mensajeGeneral(publico, 'inicio')).toBe('Hola Jenny, encontré tu web y quiero hacerte una consulta. ¿Qué necesitás saber? (web: inicio)');
    expect(mensajeGeneral(previa, 'inicio')).toContain('estuve viendo tus trabajos');
    const { portfolio: _, ...paginas } = publico.pages;
    expect(JSON.stringify([paginas, publico.services, publico.faqs, textos.mensajes.general])).not.toMatch(/mir[aá] (los|sus|sus) trabajos|trabajos reales|trabajos de este sitio|primeros planos|viendo tus trabajos/i);
  });
  it('a Google se le ofrece la página de trabajos recién cuando hay alguno', () => {
    expect([pageInGoogle(publico, 'portfolio'), pageInGoogle(previa, 'portfolio'), pageInGoogle(publico, 'inicio')]).toEqual([false, true, true]);
  });
});

describe('lo que ve el público', () => {
  it('hoy, sin ningún permiso por escrito, no muestra ninguna foto', () => {
    expect(publico.projects).toEqual([]);
    expect(publico.pages.inicio.photos.portada).toBeNull();
    expect(publico.preview).toBe(false);
  });
  it('una vista previa en internet no estrena ninguna foto: solo las que ya se veían en el sitio anterior', () => {
    const ids = new Set([...photoIdsIn(JSON.parse(JSON.stringify(enlace)))]);
    const todas = JSON.stringify(enlace);
    expect(todas).not.toContain('"f09"');
    expect(todas).toContain('"f05"');
    expect(ids.has('f09')).toBe(false);
    expect(enlace.preview).toBe(true);
    // Un trabajo con una foto que falta espera entero: su texto habla de las dos.
    expect(enlace.projects).toHaveLength(6);
    expect(enlace.projects.map((p) => p.key)).not.toContain('labio-coral-a-pincel');
    // La de portada ya se veía en el sitio anterior: en una vista previa está, marcada como todas.
    expect(enlace.pages.inicio.photos.portada?.photo).toMatchObject({ id: 'f03', blocked: true });
  });
  it('la vista previa muestra todo y avisa qué no se puede publicar', () => {
    expect(previa.preview).toBe(true);
    expect(previa.projects.every((p) => p.cover.photo.blocked && p.notes.length > 0)).toBe(true);
  });
  it('de prestado, una foto va al portfolio y no a la portada', () => {
    const fotos = new Map(seedPhotos().map((f) => [f.id, { ...f, provisional: true }]));
    const s = buildSite('semilla', seedDocuments(), fotos, false);
    expect(s.projects).toHaveLength(7);
    expect(s.pages.inicio.photos.portada).toBeNull();
    expect(s.pages.producciones.photos.foto).not.toBeNull();
    expect(s.projects.every((p) => p.notes.length === 0)).toBe(true);
  });
  it('ningún nombre ni cuenta sin verificar', () => {
    const nombres = datos.proyectos.flatMap((p) => p.creditos).filter((c) => !c.verificado && c.nombre !== 'Jenny Rojas').flatMap((c) => [c.nombre, c.cuenta?.replace('@', '')]).filter((v): v is string => !!v);
    expect(nombres.length).toBeGreaterThan(4);
    for (const n of nombres) expect(salida, n).not.toContain(n);
  });
  it('ni las preguntas pendientes ni el enlace que nombra a la persona', () => {
    expect(salida).not.toContain('instagram.com/p/');
    for (const p of datos.proyectos) for (const t of p.pendientes) expect(salida).not.toContain(t);
  });
  it('un trabajo no aparece en Google hasta que Jenny cuenta algo', () => {
    expect(previa.projects.some((p) => p.indexable)).toBe(false);
  });
});

describe('filtros y servicios', () => {
  const copias = (n: number): SourceDocument[] => {
    const docs = seedDocuments();
    const trabajos = docs.filter((d) => d.kind === 'proyecto');
    return [...docs, ...Array.from({ length: n }, (_, i) => ({ ...trabajos[i % trabajos.length]!, id: `extra-${i}`, key: `extra-${i}` }))];
  };
  const fotos = new Map(seedPhotos().map((f) => [f.id, f]));
  it('los filtros aparecen recién cuando ayudan', () => {
    expect(previa.categories).toEqual([]);
    expect(buildSite('semilla', copias(FILTER_MIN_PROJECTS - 8), fotos).categories).toEqual([]);
    const s = buildSite('semilla', copias(23), fotos);
    expect(s.projects).toHaveLength(30);
    expect(s.categories.map((c) => c.path)).toEqual(expect.arrayContaining(['/portfolio/ojos-y-cejas/', '/portfolio/piel/', '/portfolio/labios/']));
  });
  it('un servicio tiene página propia cuando hay trabajos que lo respaldan', () => {
    expect(Object.fromEntries(previa.services.map((s) => [s.key, s.path]))).toEqual({ maquillaje: '/maquillaje/', peinado: null, cejas: null });
  });
});

describe('WhatsApp', () => {
  it('acepta un número argentino escrito de cualquier forma', () => {
    for (const v of ['5491123456789', '+54 9 11 2345-6789', '54 9 (11) 2345 6789']) expect(whatsappSchema.parse(v), v).toBe('5491123456789');
  });
  it('rechaza lo que no es un número, y los de relleno', () => {
    for (const v of ['hola', '1123456789', '5491100000000', '549112345678']) expect(whatsappSchema.safeParse(v).success, v).toBe(false);
    for (const v of ['', null, undefined]) expect(whatsappSchema.parse(v), String(v)).toBeNull();
  });
});

describe('puntos sobre las fotos', () => {
  it('cada nota cae adentro del encuadre entero, y un punto de afuera de un recorte da nulo', () => {
    for (const p of previa.projects) for (const n of p.notes) {
      const foto = p.photos.find((f) => f.photo.id === n.point!.photoId)!;
      expect(pointIn(foto.photo.views.completa!, n.point!), `${p.key}: ${n.trait}`).not.toBeNull();
    }
    const ojos = seedPhotos().find((f) => f.id === 'f03')!.views.ojos!;
    expect(pointIn(ojos, { x: 0.05, y: 0.9 })).toBeNull();
    expect(pointIn({ crop: { x: 0.5, y: 0.5, width: 0.5, height: 0.25 } }, { x: 0.75, y: 0.625 })).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe('la palabra del cartel', () => {
  it('es la que eligió Jenny; si no eligió, sale del título y nunca falta', () => {
    expect(previa.projects.map((p) => p.word)).toEqual(['Lila', 'Cejas', 'Coral', 'Piel', 'Cacao', 'Ladrillo', 'Línea']);
    expect(['Piel de ventana', 'El rosa', 'Delineado gráfico en dos tonos', 'Contrarreloj y sin espejo', '¿?', ''].map(wordFrom)).toEqual(['Piel', 'rosa', 'Delineado', 'espejo', 'Nuevo', 'Nuevo']);
    // Una larga va entera y la fila la achica: «Extraordinar» no quiere decir nada.
    expect(['Extraordinariamente', 'Extraordinariamente luminosidad', 'Contrarrevolucionario encantadora'].map(wordFrom)).toEqual(['Extraordinariamente', 'luminosidad', 'encantadora']);
  });
});

describe('quién peinó', () => {
  it('dice el nombre apenas el crédito está verificado; antes, que fue otra persona', () => {
    const t = previa.projects.find((p) => p.disclaimer)!;
    expect(disclaimerOf(t)).toBe(t.disclaimer);
    expect(disclaimerOf({ ...t, credits: [{ role: 'Peinado', name: 'Nombre Verificado', account: null }] })).toBe('Peinado: Nombre Verificado.');
    expect(disclaimerOf({ credits: [{ role: 'Peinado', name: 'Nombre Verificado', account: null }], disclaimer: null })).toBeNull();
  });
});

describe('con quiénes trabajó', () => {
  const con = (creditos: Array<{ role: string; name: string }>) => [{ ...previa.projects[0]!, credits: creditos.map((c) => ({ ...c, account: null })) }];
  it('sale de los créditos verificados, no nombra a quien posa y no aparece con menos de tres', () => {
    expect(colaboraciones(previa.projects)).toEqual([]);
    expect(colaboraciones(con([{ role: 'Fotografía', name: 'Uno' }, { role: 'Peinado', name: 'Dos' }, { role: 'En la foto', name: 'Quien posa' }]))).toEqual([]);
    const g = colaboraciones(con([{ role: 'Fotografía', name: 'Uno' }, { role: 'Peinado', name: 'Dos' }, { role: 'Marca', name: 'Tres' }, { role: 'En la foto', name: 'Quien posa' }]));
    expect(g.map((x) => x.rubro)).toEqual(['Marcas y medios', 'Fotografía y video', 'Peinado']);
    expect(JSON.stringify(g)).not.toContain('Quien posa');
  });
});

describe('lo que ofrece cada ficha', () => {
  it('una clienta consulta; para una producción, el pedido sale con ese trabajo como referencia', () => {
    const t = { ...previa.projects[0]!, audience: 'clienta' as const };
    const con = { ...previa, settings: { ...previa.settings, contacto: { ...previa.settings.contacto, whatsapp: '5491122334455' } } };
    expect(accionDeTrabajo(con, t).accion).toMatchObject({ wa: true, texto: 'Escribile por WhatsApp' });
    expect(decodeURIComponent(accionDeTrabajo(con, t).accion.href)).toContain(`vi «${t.title}» en tu web`);
    const sin = { ...previa, settings: { ...previa.settings, contacto: { ...previa.settings.contacto, whatsapp: null } } };
    expect(accionDeTrabajo(sin, t)).toMatchObject({ accion: { href: `/contacto/?trabajo=${t.key}` }, otra: null });
    // El trabajo que busca una producción también lo mira una clienta: siempre puede escribir, con ese trabajo nombrado.
    const p = accionDeTrabajo(con, { ...t, audience: 'produccion' });
    expect(p.accion).toEqual({ href: `/producciones/?trabajo=${t.key}#pedido`, texto: 'Pedí presupuesto', wa: false });
    for (const a of [p.otra!, p.directo]) { expect(a.wa).toBe(true); expect(decodeURIComponent(a.href)).toContain(`vi «${t.title}» en tu web`); }
  });
  it('un servicio entra al menú completo solo si tiene página y se quiso mostrar', () => {
    expect(menuCompleto(previa).map((m) => m.nombre)).toEqual(['Trabajos', 'Servicios', 'Maquillaje', 'Producciones', 'Sobre Jenny', 'Contacto']);
    expect(menuCompleto({ ...previa, services: previa.services.map((s) => ({ ...s, inMenu: true })) }).map((m) => m.nombre)).toHaveLength(6);
    // Peinado y cejas no tienen página propia todavía: el menú dice dónde están.
    expect(entradas(previa).find((e) => e.href === '/servicios/')!.nexo).toEqual(['peinado', 'y cejas']);
  });
  it('su página no va en el menú corto hasta que haya algo suyo para contar', () => {
    const conPagina = (c: object) => ({ ...previa, pages: { ...previa.pages, 'sobre-jenny': { ...previa.pages['sobre-jenny'], ...c } } });
    expect(cartel(previa).jenny).toBeNull();
    expect(cartel(conPagina({ fields: { ...previa.pages['sobre-jenny'].fields, manera: 'Empiezo por la piel.' } })).jenny).toMatchObject({ palabra: 'Jenny' });
  });
});
