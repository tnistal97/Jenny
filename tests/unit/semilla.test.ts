import { describe, expect, it } from 'vitest';
import datos from '@contenido/proyectos.json';
import textos from '@contenido/textos.json';
import { seedDocuments, seedPermission, seedPhotos, seedSite } from '@/content/semilla';
import { accionDeTrabajo, conCursiva, enDos, MENU, renglones, rutaDeServicio } from '@/components/sitio/navegacion';
import { CONTENT, photoIdsIn, whatsappSchema } from '@/domain/contenido';
import { canShowPhoto } from '@/domain/estados';
import { buildSite, disclaimerOf, type ImageView, pageInGoogle, wordFrom } from '@/domain/sitio';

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
    for (const id of ['f08', 'f09', 'f11', 'f12']) expect(existentes.has(id), id).toBe(false);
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

describe('la primera versión, recuperada', () => {
  it('trae sus textos, sus trabajos y sus seis servicios', () => {
    const { inicio } = publico.pages;
    expect([inicio.fields.titulo, inicio.fields.tituloCursiva]).toEqual(['Makeup, Hair', '& Brows.']);
    expect(publico.projects.map((p) => p.title)).toEqual(['Caro Calvagni', 'Sofi Fernández', 'Cami Mayan', 'China Dominicci', 'Glam luminoso', 'Soft glam', 'Nude glow']);
    expect(publico.services.map((s) => s.name)).toEqual(['Makeup', 'Hair styling', 'Brows', 'Eventos', 'Producciones', 'Contenido para redes']);
    expect(renglones(inicio.fields.clientas)).toHaveLength(8);
    expect(renglones(inicio.fields.voces).map((v) => enDos(v)[0])).toEqual(['@barbymencia', '@sammrld', '@celerobledo.hs', '@atriomaria']);
    expect(conCursiva(inicio.fields.filosofia!).filter((t) => t.cursiva).map((t) => t.texto)).toEqual(['firma.']);
    expect(MENU.map((m) => m.nombre)).toEqual(['Inicio', 'Trabajos', 'Sobre mí', 'Servicios', 'Portfolio', 'Instagram', 'Contacto']);
  });
  it('no vuelve lo que era inventado: ni puntaje, ni cantidad de reseñas, ni preguntas de la plantilla', () => {
    expect(JSON.stringify([textos, datos])).not.toMatch(/ratingValue|"5[.,]0"|reseñas|con una seña|2 a 6 meses|Jennifer/);
  });
  it('a Google se le ofrece la página de trabajos solo si hay alguno', () => {
    expect([pageInGoogle(publico, 'portfolio'), pageInGoogle({ ...publico, projects: [] }, 'portfolio')]).toEqual([true, false]);
  });
});

describe('lo que ve el público', () => {
  it('las fotos que ya se veían siguen, por una decisión anotada que no se confunde con un permiso', () => {
    expect(publico.preview).toBe(false);
    expect(publico.pages.inicio.photos.portada?.photo.id).toBe('f01');
    expect(publico.projects).toHaveLength(7);
    for (const f of seedPhotos()) {
      const p = seedPermission(f.id);
      expect(p, f.id).toMatchObject({ antes: true, persona: 'pendiente', autor: 'pendiente', constancia: null });
      expect(p.decision, f.id).toContain('sigue pendiente');
    }
  });
  it('un «no» le gana a la decisión, y retirarla también', () => {
    const p = { subject: 'pendiente' as const, author: 'pendiente' as const, provisionalUntil: null, ownerDecision: 'Ya se veía', retired: false };
    expect(canShowPhoto(p, '2027-01-01')).toBe(true);
    for (const no of [{ subject: 'rechazada' as const }, { author: 'rechazada' as const }, { retired: true }, { ownerDecision: null }]) expect(canShowPhoto({ ...p, ...no }, '2027-01-01'), JSON.stringify(no)).toBe(false);
  });
  it('la que nunca se publicó y la que no se puede usar no están en ninguna versión', () => {
    for (const s of [previa, enlace, publico]) expect(JSON.stringify(s)).not.toMatch(/"f0[89]"|encaje-negro|editorial-glow/);
  });
  it('de prestado, una foto va al portfolio y no a la portada', () => {
    const fotos = new Map(seedPhotos().map((f) => [f.id, { ...f, provisional: true }]));
    const s = buildSite('semilla', seedDocuments(), fotos, false);
    expect(s.projects).toHaveLength(7);
    expect(s.pages.inicio.photos.portada).toBeNull();
    expect(s.pages.producciones.photos.foto).not.toBeNull();
    expect(s.projects.every((p) => p.notes.length === 0)).toBe(true);
  });
  it('los créditos son los de la primera versión, y lo que falta saber no sale', () => {
    const de = (k: string) => publico.projects.find((p) => p.key === k)!.credits.map((c) => `${c.role}: ${c.account ?? c.name}`);
    expect(de('piel-satinada')).toEqual(['Peinado: celerobledo.hs', 'En la foto: carocalvagni']);
    expect(de('sombra-lila-metalizada')).toEqual(['Peinado: mauromaxdebrito', 'En la foto: sofifernandez']);
    expect(de('labio-rosa-ladrillo')).toEqual([]);
    for (const p of datos.proyectos) for (const t of p.pendientes) expect(salida).not.toContain(t);
  });
  it('un trabajo no aparece en Google hasta que Jenny cuenta algo', () => {
    expect(previa.projects.some((p) => p.indexable)).toBe(false);
  });
});

describe('categorías y servicios', () => {
  it('están las cinco de la primera versión, cada una con su página; una sin trabajos no aparece', () => {
    expect(publico.categories.map((c) => [c.name, c.path, c.projects.length])).toEqual([['Beauty', '/portfolio/beauty/', 3], ['Editorial', '/portfolio/editorial/', 1], ['Social', '/portfolio/social/', 1], ['Hair', '/portfolio/hair/', 1], ['Brows', '/portfolio/brows/', 1]]);
  });
  it('un servicio tiene página propia cuando hay trabajos que lo respaldan; los demás llevan a su lugar en la lista', () => {
    expect(Object.fromEntries(previa.services.map((s) => [s.key, rutaDeServicio(s)]))).toEqual({ maquillaje: '/maquillaje/', peinado: '/servicios/#peinado', cejas: '/servicios/#cejas', eventos: '/servicios/#eventos', producciones: '/producciones/', contenido: '/servicios/#contenido' });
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
    expect(previa.projects.every((p) => p.word)).toBe(true);
    expect(['Piel de ventana', 'El rosa', 'Delineado gráfico en dos tonos', 'Contrarreloj y sin espejo', '¿?', ''].map(wordFrom)).toEqual(['Piel', 'rosa', 'Delineado', 'espejo', 'Nuevo', 'Nuevo']);
    // Una larga va entera y la fila la achica: «Extraordinar» no quiere decir nada.
    expect(['Extraordinariamente', 'Extraordinariamente luminosidad', 'Contrarrevolucionario encantadora'].map(wordFrom)).toEqual(['Extraordinariamente', 'luminosidad', 'encantadora']);
  });
});

describe('quién peinó', () => {
  it('dice el nombre apenas el crédito está verificado; antes, que fue otra persona', () => {
    const t = { ...previa.projects[0]!, credits: [], disclaimer: 'El peinado es de otra persona del equipo.' };
    expect(disclaimerOf(t)).toBe(t.disclaimer);
    expect(disclaimerOf({ ...t, credits: [{ role: 'Peinado', name: 'Nombre Verificado', account: null }] })).toBe('Peinado: Nombre Verificado.');
    expect(disclaimerOf({ credits: [{ role: 'Peinado', name: 'Nombre Verificado', account: null }], disclaimer: null })).toBeNull();
  });
});

describe('lo que ofrece cada ficha', () => {
  it('siempre se le puede escribir con ese trabajo nombrado; para una producción, además, está el pedido', () => {
    const t = { ...previa.projects[0]!, audience: 'clienta' as const };
    const con = accionDeTrabajo(previa, t);
    expect(con).toMatchObject({ accion: { wa: true, texto: 'Escribime' }, pedido: null });
    expect(decodeURIComponent(con.accion.href)).toContain(`wa.me/5491154761017?text=¡Hola Jenny! Vi «${t.title}» en tu portfolio`);
    expect(accionDeTrabajo(previa, { ...t, audience: 'produccion' }).pedido).toBe(`/producciones/?trabajo=${t.key}#pedido`);
    const sin = { ...previa, settings: { ...previa.settings, contacto: { ...previa.settings.contacto, whatsapp: null } } };
    expect(accionDeTrabajo(sin, t).accion).toMatchObject({ wa: false, href: `/contacto/?trabajo=${t.key}` });
  });
});
