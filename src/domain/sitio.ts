// Lo que ve el sitio: el contenido ya armado, sin nada privado. Lo produce buildSite() a partir de los
// documentos y las fotos, vengan de la base o del contenido semilla del repositorio.
//
// Regla: lo que no entra acá no puede salir. Los créditos sin confirmar, las notas internas, las preguntas
// pendientes y los permisos se descartan en este paso, no en la pantalla.
import type { Category, Faq, Page, PhotoRef, Post, Project, Service, Settings, Testimonial } from './contenido';
import { parseSettings, projectSchema, serviceSchema, categorySchema, faqSchema, pageSchema, postSchema, testimonialSchema } from './contenido';
import { type Craft, type DocumentKind, TRAIT_LABEL, type Trait, TRAITS } from './estados';
import { PAGE_KEYS, type PageKey } from './paginas';

// ───────────────────────── imágenes ─────────────────────────

export interface ImageFile { width: number; height: number; avif: string | null; webp: string }
export interface ImageView {
  name: string; alt: string; width: number; height: number; color: string; files: ImageFile[];
  /** Qué parte de la foto es, en fracciones de 0 a 1. Nulo: la foto entera. */
  crop: { x: number; y: number; width: number; height: number } | null;
  /** Hasta qué ancho en pantalla se ve nítida, en px. */
  sharp: number;
}
/** Cuánto ocupa la cara en una foto donde nadie la marcó: más bien grande, para que un recorte nunca se acerque de más. */
export const UNMARKED_FACE = 0.3;
export interface SitePhoto {
  id: string;
  focal: { x: number; y: number };
  /** Centro y ancho de la cara, en fracciones de la foto entera. */
  face: { x: number; y: number; width: number };
  /** Un punto del labio, si alguna nota lo marca, aunque la nota todavía no se pueda leer: centra los acercamientos. */
  mouth?: { x: number; y: number };
  views: Record<string, ImageView>;
  /** JPEG de 1200 × 630 para compartir. */
  share: string | null;
  /** Solo en la vista previa: todavía no se puede mostrar en el sitio. */
  blocked?: boolean;
  /** Se muestra por un plazo, mientras se consigue el permiso: no puede ir en la portada. */
  provisional?: boolean;
}
/** Una foto con el encuadre elegido, lista para dibujar. */
export interface SiteImage { photo: SitePhoto; view: string; caption: string }

// ───────────────────────── contenido ─────────────────────────

/** Quien posa no hizo la foto ni el maquillaje: no es una colaboración y su nombre no se le manda a Google, aunque esté verificado. */
/** Un rol como lo escriba ella: «Fotógrafa», «fotografo», «Cámara». Sin tildes ni mayúsculas, para compararlo. */
export const plainRole = (role: string) => role.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const isPosing = (role: string) => /en la foto|modelo|posa|talento|protagonista/.test(plainRole(role));
const PELO = /pelo|peina|hair/i;
/** Quién peinó, si su crédito está verificado. */
export const hairBy = (t: Pick<SiteProject, 'credits'>): string | null => t.credits.find((c) => PELO.test(c.role))?.name ?? null;
/** La aclaración es sobre el peinado y ya está verificado quién peinó: el nombre dice más. Si habla de otra cosa, vale como la escribió Jenny. */
export const hairIsCredited = (t: Pick<SiteProject, 'credits' | 'disclaimer'>): boolean => hairBy(t) !== null && PELO.test(t.disclaimer ?? '');
/** Lo que se aclara junto a la foto: con nombre apenas se puede; si no, que lo hizo otra persona. */
export const disclaimerOf = (t: Pick<SiteProject, 'credits' | 'disclaimer'>): string | null => (hairIsCredited(t) ? `Peinado: ${hairBy(t)}.` : t.disclaimer);
export interface SiteCredit { role: string; name: string; account: string | null }
export interface SiteNote { trait: string; text: string; tone: string | null; /** Lo hizo otra persona del equipo. */ other: boolean; point: { photoId: string; x: number; y: number } | null }
export interface SiteProject {
  key: string; path: string;
  title: string; summary: string; description: string;
  /** La palabra del cartel. Nunca está vacía. */
  word: string;
  category: { key: string; name: string } | null;
  traits: Trait[];
  story: string;
  crafts: Craft[];
  /** «Maquillaje», «Maquillaje y cejas»: lo que hizo Jenny, en una línea. */
  date: string | null;
  /** La portada, con el encuadre parado y el acostado. */
  cover: { photo: SitePhoto; vertical: string; horizontal: string };
  photos: SiteImage[];
  details: SiteImage[];
  notes: SiteNote[];
  disclaimer: string | null;
  credits: SiteCredit[];
  instagramUrl: string | null;
  audience: Project['audience'];
  featured: boolean;
  /** Puede aparecer en Google: Jenny contó algo que la foto no dice. */
  indexable: boolean;
  related: Array<{ key: string; reason: string }>;
  seo: Project['seo'];
}
export interface SiteCategory extends Omit<Category, 'rule'> {
  key: string; path: string;
  /** Claves de sus trabajos, en el orden de Jenny. */
  projects: string[];
}
export interface SiteService extends Omit<Service, 'photo' | 'projects'> {
  key: string; photo: SiteImage | null; projects: string[];
  /** Su página propia. Nulo: todavía no hay trabajos que la respalden y vive como un párrafo en /servicios/. */
  path: string | null;
}
export interface SitePage extends Omit<Page, 'photos'> { photos: Record<string, SiteImage | null> }

export interface Site {
  /** De dónde sale: el repositorio, la base, o los borradores que ve Jenny en la vista previa. */
  source: 'semilla' | 'base' | 'borrador';
  /** Incluye cosas que todavía no se pueden publicar: fotos sin permiso, notas sin leer. Nunca en producción. */
  preview: boolean;
  settings: Settings;
  pages: Record<PageKey, SitePage>;
  projects: SiteProject[];
  /** Los filtros del portfolio: primero por rasgo y después por tipo. Vacío mientras no haya trabajos suficientes. */
  categories: SiteCategory[];
  services: SiteService[];
  faqs: Array<Faq & { id: string }>;
  testimonials: Array<Pick<Testimonial, 'author' | 'role' | 'text' | 'month'> & { id: string }>;
  posts: Array<{ id: string; url: string; format: Post['format']; caption: string; date: string | null; image: SiteImage }>;
}

/**
 * Un filtro tiene que ayudar a encontrar, no mostrar un hueco: aparece con doce trabajos y dos categorías de
 * cuatro. Con menos, los rasgos llevan a la comparación de la misma página.
 */
export const FILTER_MIN_PROJECTS = 12;
export const FILTER_MIN_PER_CATEGORY = 4;
/** Trabajos propios que necesita un servicio para tener su página. */
export const MIN_PER_SERVICE = 3;

/** Una página fija se le ofrece a Google si está marcada. Trabajos, además, recién cuando hay alguno para mirar: vacía no le sirve a nadie. */
export const pageInGoogle = (site: Pick<Site, 'pages' | 'projects'>, key: PageKey): boolean => site.pages[key].seo.index && (key !== 'portfolio' || site.projects.length > 0);

export interface SourceDocument { id: string; kind: DocumentKind; key: string; data: unknown }

const MENUDAS = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'para', 'por', 'sin', 'un', 'una', 'y']);
/** Si Jenny no eligió la palabra del cartel: la primera del título que diga algo y entre al lado de una foto. */
export function wordFrom(title: string): string {
  const palabras = title.split(/[^\p{L}\d]+/u).filter((p) => p && !MENUDAS.has(p.toLowerCase()));
  // Una palabra larga va entera y la fila la achica: cortada no dice nada.
  return palabras.find((p) => p.length <= 9) ?? palabras.find((p) => p.length <= 12) ?? palabras[0] ?? 'Nuevo';
}

/** La dirección de cada rasgo: /portfolio/ojos-y-cejas/. */
export const TRAIT_KEY: Record<Trait, string> = { ojos: 'ojos-y-cejas', piel: 'piel', labios: 'labios' };

/**
 * Arma el sitio. `photos` trae solo lo que se puede mostrar (o todo, marcado, en la vista previa): una foto
 * que no está ahí desaparece de donde estuviera, y un trabajo que se queda sin fotos no se muestra.
 */
export function buildSite(source: Site['source'], documents: readonly SourceDocument[], photos: ReadonlyMap<string, SitePhoto>, preview = source === 'borrador'): Site {
  // Las notas sin aprobar no salen, pero el punto del labio no dice nada de nadie: es una coordenada para encuadrar.
  const bocas = new Map(documents.filter((d) => d.kind === 'proyecto').flatMap((d) => projectSchema.parse(d.data).notes).flatMap((n): Array<[string, { x: number; y: number }]> => (n.point && /^labio/i.test(n.trait) ? [[n.point.photoId, { x: n.point.x, y: n.point.y }]] : [])));
  const fotos = new Map([...photos].map(([id, f]): [string, SitePhoto] => { const mouth = bocas.get(id); return [id, mouth ? { ...f, mouth } : f]; }));
  const de = <T>(kind: DocumentKind, schema: { parse(v: unknown): T }) => documents.filter((d) => d.kind === kind).map((d) => ({ id: d.id, key: d.key, data: schema.parse(d.data) }));
  const imagen = (ref: (PhotoRef & { caption?: string }) | null | undefined): SiteImage | null => {
    const photo = ref && fotos.get(ref.photoId);
    if (!photo) return null;
    // Un encuadre que ya no existe cae a la foto entera.
    return { photo, view: photo.views[ref.view] ? ref.view : 'completa', caption: ref.caption ?? '' };
  };
  const imagenes = (refs: ReadonlyArray<PhotoRef & { caption?: string }>) => refs.flatMap((r) => imagen(r) ?? []);

  const settings = parseSettings(Object.fromEntries(documents.filter((d) => d.kind === 'ajuste').map((d) => [d.key, (d.data as { values?: unknown }).values])));
  const categorias = new Map(de('categoria', categorySchema).map((c) => [c.key, c.data]));

  const projects = de('proyecto', projectSchema).flatMap(({ key, data: p }): SiteProject[] => {
    const fotos = imagenes(p.photos);
    const portada = fotos[0];
    if (!portada) return [];
    const categoria = categorias.get(p.category);
    const credits = p.credits.filter((c) => c.visible && (c.name || c.account)).map((c) => ({ role: c.role, name: c.name ?? `@${c.account}`, account: c.account }));
    return [{
      key, path: `/portfolio/${key}/`, title: p.title, word: p.word || wordFrom(p.title), summary: p.summary, description: p.description,
      category: categoria ? { key: p.category, name: categoria.name } : null, traits: p.traits, story: p.story,
      crafts: p.crafts, date: p.date,
      cover: { photo: portada.photo, vertical: portada.photo.views[p.coverVertical] ? p.coverVertical : portada.view, horizontal: portada.photo.views[p.coverHorizontal] ? p.coverHorizontal : portada.view },
      photos: fotos, details: imagenes(p.details),
      notes: preview || p.notesApproved ? p.notes.map((n) => ({ ...n, point: n.point && photos.has(n.point.photoId) ? n.point : null })) : [],
      disclaimer: p.disclaimer, credits,
      instagramUrl: p.showInstagram ? p.instagramUrl : null,
      audience: p.audience, featured: p.featured, indexable: p.seo.index && p.story.trim() !== '', related: p.related, seo: p.seo,
    }];
  });
  const publicados = new Set(projects.map((p) => p.key));
  for (const p of projects) p.related = p.related.filter((r) => publicados.has(r.key) && r.key !== p.key);

  // «Beauty» es el tipo por defecto: solo sirve de filtro cuando hay otro tipo con trabajos suficientes.
  const tipos = [...categorias].map(([key, c]) => ({ key, name: c.name, description: c.description, projects: projects.filter((p) => p.category?.key === key).map((p) => p.key) }))
    .filter((c, _, todas) => c.key !== 'beauty' || todas.some((o) => o.key !== 'beauty' && o.projects.length >= FILTER_MIN_PER_CATEGORY));

  const paginas = new Map(de('pagina', pageSchema).map((p) => [p.key, p.data]));
  const vacia = pageSchema.parse({});
  const pages = Object.fromEntries(PAGE_KEYS.map((key) => {
    const p = paginas.get(key) ?? vacia;
    // La foto más visible del sitio no puede estar de prestado.
    const enPortada = (id: string, i: SiteImage | null) => (key === 'inicio' && id.startsWith('portada') && i?.photo.provisional && !preview ? null : i);
    return [key, { fields: p.fields, seo: p.seo, photos: Object.fromEntries(Object.entries(p.photos).map(([id, ref]) => [id, enPortada(id, imagen(ref))])) }];
  })) as Record<PageKey, SitePage>;

  const categories = [
    ...TRAITS.map((t) => ({ key: TRAIT_KEY[t], name: TRAIT_LABEL[t], description: '', projects: projects.filter((p) => p.traits.includes(t)).map((p) => p.key) })),
    ...tipos,
  ].filter((c) => c.projects.length >= FILTER_MIN_PER_CATEGORY).map((c) => ({ ...c, path: `/portfolio/${c.key}/` }));

  return {
    source, preview, settings, pages, projects,
    categories: projects.length >= FILTER_MIN_PROJECTS && categories.length >= 2 ? categories : [],
    services: de('servicio', serviceSchema).map(({ key, data: s }) => {
      const propios = (s.projects.length ? s.projects : projects.filter((p) => s.craft && p.crafts.includes(s.craft)).map((p) => p.key)).filter((k) => publicados.has(k));
      return { ...s, key, path: propios.length >= MIN_PER_SERVICE ? `/${key}/` : null, photo: imagen(s.photo), projects: propios };
    }),
    faqs: de('pregunta', faqSchema).map((f) => ({ id: f.id, ...f.data })),
    testimonials: settings.modulos.testimonios
      ? de('testimonio', testimonialSchema).filter((t) => t.data.authorized).map(({ id, data: t }) => ({ id, author: t.author, role: t.role, text: t.text, month: t.month }))
      : [],
    posts: settings.modulos.instagram
      ? de('publicacion', postSchema).flatMap(({ id, data: p }) => { const image = imagen(p.photo); return p.url && image ? [{ id, url: p.url, format: p.format, caption: p.caption, date: p.date, image }] : []; })
      : [],
  };
}
