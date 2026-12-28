// Las formas del contenido que se edita desde el panel. Un esquema por tipo: los usan el panel, la base,
// el sitio y el contenido semilla del repositorio.
//
// Dos exigencias distintas:
// - el esquema controla la forma (tipos y largos) y acepta un borrador a medio escribir;
// - publishProblems() dice, en palabras de Jenny, qué falta para poder publicarlo.
import { z } from 'zod';
import { formatDay, formatMonth, today } from '@/lib/fechas';
import { nombrados, sinEnlaces } from '@/lib/oraciones';
import { DAY_PARTS } from './agenda';
import { CRAFTS, type DocumentKind, TRAITS } from './estados';
import { PAGES, type PageKey } from './paginas';

const texto = (max: number, etiqueta = 'Este texto') => z.string().trim().max(max, `${etiqueta} es largo: hasta ${max} letras.`).default('');
const opcional = (max: number) => z.string().trim().max(max, `Hasta ${max} letras.`).nullable().default(null).transform((v) => v || null);
/** Solo https: un enlace editable nunca puede ejecutar código ni salir por http. */
const enlace = z.string().trim().max(400).refine((v) => v === '' || /^https:\/\/[^\s"'<>]+$/.test(v), 'El enlace tiene que empezar con https://').nullable().default(null).transform((v) => v || null);
const cuenta = z.string().trim().transform((v) => v.replace(/^@/, '')).refine((v) => v === '' || /^[\w.]{1,30}$/.test(v), 'Escribí el usuario, sin @ ni espacios.').nullable().default(null).transform((v) => v || null);
const clave = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);

/** Una foto y el encuadre con el que se muestra. `photoId` es el nombre que la base busca en los documentos. */
export const photoRefSchema = z.object({ photoId: z.string().min(1).max(60), view: z.string().max(60).default('completa') });
export type PhotoRef = z.output<typeof photoRefSchema>;

const seo = z.object({
  title: texto(70, 'El título para Google'),
  description: texto(170, 'La descripción para Google'),
  /** Permitir que aparezca en Google. */
  index: z.boolean().default(false),
}).prefault({});

// ───────────────────────── trabajos ─────────────────────────

/** Un trabajo nace con el sí: igual no se ofrece a Google hasta que tenga un relato (`indexable`, en domain/sitio.ts). */
const seoDeTrabajo = seo.unwrap().extend({ index: z.boolean().default(true) }).prefault({});

export const creditSchema = z.object({
  role: texto(40, 'El rol'),
  name: opcional(80),
  account: cuenta,
  /** Se comprobó y la persona está de acuerdo con aparecer. Sin eso no sale del panel. */
  visible: z.boolean().default(false),
});
export type Credit = z.output<typeof creditSchema>;

export const projectSchema = z.object({
  title: texto(60, 'El título'),
  /** La palabra que se lee del alto de la foto: «Lila». Vacía, sale del título. */
  word: texto(12, 'La palabra'),
  summary: texto(160, 'La frase'),
  description: texto(1200, 'La descripción'),
  /** Clave de la categoría: para qué se hizo (beauty, eventos, editorial…). */
  category: z.string().max(80).default(''),
  /** Qué mirar primero. Es el filtro del portfolio. */
  traits: z.array(z.enum(TRAITS)).max(3).default([]),
  /** Qué le pidieron y cómo lo resolvió. Lo único que la foto no puede decir: solo lo escribe Jenny. */
  story: texto(900, 'El relato'),
  /** Qué hizo Jenny en este trabajo. De acá sale su crédito: no se deduce de la foto. */
  crafts: z.array(z.enum(CRAFTS)).max(3).default([]),
  /** Mes en que se publicó: "2026-05". Nulo: no se muestra. */
  date: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Elegí mes y año.').nullable().default(null),
  /** La primera es la portada. */
  photos: z.array(photoRefSchema.extend({ caption: texto(140, 'El epígrafe') })).max(30).default([]),
  /** Encuadres de la portada en la galería: parada (4:5) y acostada (3:2). */
  coverVertical: z.string().max(60).default('completa'),
  coverHorizontal: z.string().max(60).default('completa'),
  /** Acercamientos de la misma toma. */
  details: z.array(photoRefSchema.extend({ caption: texto(140, 'El epígrafe') })).max(12).default([]),
  /** Lo que se ve, rasgo por rasgo. El punto es la posición sobre la foto, en fracciones. */
  notes: z.array(z.object({
    trait: texto(30, 'El rasgo'), text: texto(180, 'La nota'),
    point: photoRefSchema.pick({ photoId: true }).extend({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).nullable().default(null),
    tone: z.string().regex(/^#[0-9a-f]{6}$/i).nullable().default(null),
    /** Lo hizo otra persona: el peinado, por ejemplo. Se dice aparte. */
    other: z.boolean().default(false),
  })).max(8).default([]),
  /** Jenny leyó las notas y está de acuerdo. Sin eso no salen al público. */
  notesApproved: z.boolean().default(false),
  /** Aclaración que se muestra siempre, aunque falte el nombre: «El peinado es de otra persona del equipo». */
  disclaimer: opcional(160),
  credits: z.array(creditSchema).max(20).default([]),
  /** Publicación original. Solo se enlaza si los créditos que nombra están verificados. */
  instagramUrl: enlace,
  showInstagram: z.boolean().default(false),
  /** Decide el botón de la página: consultar por WhatsApp o pedir presupuesto. */
  audience: z.enum(['clienta', 'produccion']).default('clienta'),
  featured: z.boolean().default(false),
  related: z.array(z.object({ key: clave, reason: texto(80, 'El motivo') })).max(6).default([]),
  /** No publicar antes de este día: producciones con fecha de salida. */
  embargo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  seo: seoDeTrabajo,
  /** Preguntas abiertas para Jenny. Privado. */
  pending: z.array(z.string().max(300)).max(20).default([]),
});
export type Project = z.output<typeof projectSchema>;

export const categorySchema = z.object({
  name: texto(40, 'El nombre'),
  description: texto(200, 'La descripción'),
  /** Qué tiene que cumplir un trabajo para entrar acá. Ayuda del panel. */
  rule: texto(200),
});
export type Category = z.output<typeof categorySchema>;

// ───────────────────────── servicios, preguntas, testimonios, Instagram ─────────────────────────

export const serviceSchema = z.object({
  /** Como aparece en el menú: «Maquillaje». */
  name: texto(40, 'El nombre'),
  craft: z.enum(CRAFTS).nullable().default(null),
  heading: texto(90, 'El título de la página'),
  lead: texto(320, 'La bajada'),
  blocks: z.array(z.object({ title: texto(80, 'El título'), text: texto(900, 'El texto') })).max(8).default([]),
  /** De qué depende el valor, o el valor si Jenny lo quiere mostrar. */
  priceText: texto(300, 'El texto del valor'),
  priceFrom: z.number().int().positive().max(100_000_000).nullable().default(null),
  priceUpdated: z.string().regex(/^\d{4}-\d{2}$/).nullable().default(null),
  photo: photoRefSchema.nullable().default(null),
  /** Trabajos que se muestran en la página. Vacío: los que tengan este oficio. */
  projects: z.array(clave).max(12).default([]),
  whatsapp: texto(300, 'El mensaje de WhatsApp'),
  /** Mostrar en el menú. */
  inMenu: z.boolean().default(true),
  seo,
});
/** «Desde $80.000, en diciembre de 2026». Con el mes al lado: un precio viejo sin fecha promete de más. */
export const priceLine = (s: { priceFrom: number | null; priceUpdated: string | null }): string | null => (s.priceFrom ? `Desde $${new Intl.NumberFormat('es-AR').format(s.priceFrom)}${s.priceUpdated ? `, en ${formatMonth(s.priceUpdated)}` : ''}.` : null);
export type Service = z.output<typeof serviceSchema>;

export const faqSchema = z.object({
  question: texto(140, 'La pregunta'),
  answer: texto(700, 'La respuesta'),
  scope: z.enum(['general', 'clientas', 'producciones']).default('general'),
});
export type Faq = z.output<typeof faqSchema>;

export const testimonialSchema = z.object({
  author: texto(80, 'El nombre'),
  role: texto(80, 'El detalle'),
  text: texto(600, 'El testimonio'),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullable().default(null),
  /** La persona dijo que sí a publicarlo. La base lo exige junto con la constancia. */
  authorized: z.boolean().default(false),
  /** Privado: cómo y cuándo dio el permiso. */
  permissionNote: texto(300, 'La constancia'),
});
export type Testimonial = z.output<typeof testimonialSchema>;

export const postSchema = z.object({
  url: enlace,
  format: z.enum(['foto', 'carrusel', 'reel']).default('foto'),
  caption: texto(140, 'El texto'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  photo: photoRefSchema.nullable().default(null),
});
export type Post = z.output<typeof postSchema>;

// ───────────────────────── páginas ─────────────────────────

/** Los textos y las fotos de una página fija. Qué campos tiene cada una está en src/domain/paginas.ts. */
export const pageSchema = z.object({
  fields: z.record(z.string().max(40), z.string().max(4000)).default({}),
  photos: z.record(z.string().max(40), photoRefSchema.nullable()).default({}),
  seo,
});
export type Page = z.output<typeof pageSchema>;

// ───────────────────────── ajustes ─────────────────────────

const relleno = (n: string) => /(\d)\1{6}/.test(n);
/** WhatsApp argentino: 549 y diez cifras. Un número de relleno vale lo mismo que ninguno. */
export const whatsappSchema = z.string().trim()
  .refine((v) => v === '' || (/^[\d\s()+.-]+$/.test(v) && /^549\d{10}$/.test(v.replace(/\D/g, '')) && !relleno(v.replace(/\D/g, ''))), 'Escribilo con código de país y de área: 54 9 11 2233 4455.')
  .transform((v) => v.replace(/\D/g, '')).nullable().default(null).transform((v) => v || null);

/** Todos los ajustes en un solo documento por clave. Se aplican al guardar. */
export const SETTINGS = {
  contacto: z.object({
    whatsapp: whatsappSchema,
    email: z.union([z.literal(''), z.email('Revisá el email.')]).nullable().default(null).transform((v) => v || null),
    /** Email que se muestra en Producciones: las agencias y productoras contratan por mail. */
    emailVisible: z.boolean().default(false),
    instagram: cuenta,
    tiktok: cuenta,
    /** Otras redes confirmadas. */
    links: z.array(z.object({ label: texto(30, 'El nombre'), url: enlace })).max(6).default([]),
    /** Plazo de respuesta que puede cumplir: «en el día». */
    responseTime: opcional(60),
  }),
  zona: z.object({
    city: texto(60, 'La ciudad'),
    /** Barrio confirmado. Nulo: el sitio dice solo la ciudad. */
    neighborhood: opcional(60),
    /** Cómo atiende: «En su estudio, con turno». Nulo: no se dice. */
    mode: opcional(160),
    /** Dirección, solo si recibe en un lugar propio y la quiere publicar. */
    address: opcional(160),
  }),
  modulos: z.object({
    /** Agenda interna: trabajos confirmados y fechas en opción. */
    agenda: z.boolean().default(false),
    /** Calendario público: solo si la agenda está prendida. Nunca muestra quién ni dónde. */
    calendarioPublico: z.boolean().default(false),
    testimonios: z.boolean().default(false),
    instagram: z.boolean().default(false),
  }),
  calendario: z.object({
    week: z.array(z.array(z.enum(DAY_PARTS))).length(7).default([[], [], [], [], [], [], []]),
    minNoticeDays: z.number().int().min(0).max(90).default(1),
    monthsAhead: z.number().int().min(1).max(18).default(6),
    minFreeMinutes: z.number().int().min(60).max(720).default(180),
  }),
  medicion: z.object({
    ga4Id: z.string().regex(/^(G-[A-Z0-9]{6,14})?$/, 'Formato: G-XXXXXXXXXX').nullable().default(null).transform((v) => v || null),
    googleAdsId: z.string().regex(/^(AW-\d{6,14})?$/, 'Formato: AW-123456789').nullable().default(null).transform((v) => v || null),
    googleAdsLeadLabel: z.string().regex(/^[\w-]{0,40}$/).nullable().default(null).transform((v) => v || null),
    googleAdsWhatsappLabel: z.string().regex(/^[\w-]{0,40}$/).nullable().default(null).transform((v) => v || null),
    searchConsole: z.string().regex(/^[\w-]{0,80}$/).nullable().default(null).transform((v) => v || null),
  }),
  sitio: z.object({
    /** false: el sitio pide a los buscadores que no lo muestren. */
    indexable: z.boolean().default(false),
    /** Aviso breve arriba de todo. */
    notice: opcional(140),
  }),
} as const;
export type SettingsKey = keyof typeof SETTINGS;
export type Settings = { [K in SettingsKey]: z.output<(typeof SETTINGS)[K]> };
export const SETTINGS_KEYS = Object.keys(SETTINGS) as SettingsKey[];

/** Completa lo que falte con los valores iniciales. Un valor inválido guardado cae al inicial. */
export function parseSettings(values: Partial<Record<string, unknown>>): Settings {
  return Object.fromEntries(SETTINGS_KEYS.map((key) => {
    const parsed = SETTINGS[key].safeParse(values[key] ?? {});
    return [key, parsed.success ? parsed.data : SETTINGS[key].parse({})];
  })) as Settings;
}

const settingsSchema = z.object({ values: z.record(z.string(), z.unknown()).default({}) });

// ───────────────────────── registro ─────────────────────────

export const CONTENT = {
  proyecto: { schema: projectSchema, label: 'Trabajo', plural: 'Trabajos', path: '/portfolio/' },
  categoria: { schema: categorySchema, label: 'Categoría', plural: 'Categorías', path: '/portfolio/' },
  servicio: { schema: serviceSchema, label: 'Servicio', plural: 'Servicios', path: '/' },
  pagina: { schema: pageSchema, label: 'Página', plural: 'Páginas', path: null },
  pregunta: { schema: faqSchema, label: 'Pregunta', plural: 'Preguntas', path: null },
  testimonio: { schema: testimonialSchema, label: 'Testimonio', plural: 'Testimonios', path: null },
  publicacion: { schema: postSchema, label: 'Publicación', plural: 'Instagram', path: null },
  ajuste: { schema: settingsSchema, label: 'Ajuste', plural: 'Ajustes', path: null },
} as const satisfies Record<DocumentKind, { schema: z.ZodType; label: string; plural: string; path: string | null }>;

export type ContentOf<K extends DocumentKind> = z.output<(typeof CONTENT)[K]['schema']>;

/** Dirección pública de un documento, con barra final. Nulo si no tiene página propia. */
export const pathOf = (kind: DocumentKind, key: string): string | null => (CONTENT[kind].path === null ? null : `${CONTENT[kind].path}${key}/`);

/** Todas las fotos que nombra un documento, sin importar dónde. */
/**
 * Un documento nombra a otro por su dirección: los trabajos parecidos, el tipo de un trabajo y los enlaces `[texto](clave)`.
 * Cuando esa dirección cambia, todo lo que la nombraba tiene que seguir llevando al mismo lugar.
 */
export function retarget<T>(data: T, kind: DocumentKind, from: string, to: string): T {
  const cambiar = (v: unknown, campo = ''): unknown => {
    if (typeof v === 'string') return kind === 'categoria' && campo === 'category' && v === from ? to : kind === 'proyecto' ? v.replaceAll(`](${from})`, `](${to})`) : v;
    if (Array.isArray(v)) return v.map((x) => (kind === 'proyecto' && campo === 'related' && (x as { key?: string })?.key === from ? { ...(x as object), key: to } : cambiar(x)));
    return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cambiar(x, k)])) : v;
  };
  return cambiar(data) as T;
}

export function photoIdsIn(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => photoIdsIn(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) if (k === 'photoId' && typeof v === 'string') out.add(v); else photoIdsIn(v, out);
  }
  return out;
}

const falta = (condicion: unknown, mensaje: string) => (condicion ? [] : [mensaje]);

/** Lo que falta para publicar, en palabras de Jenny. El permiso de las fotos se controla aparte. */
export function publishProblems<K extends DocumentKind>(kind: K, data: ContentOf<K>): string[] {
  switch (kind) {
    case 'proyecto': {
      const p = data as Project;
      return [
        ...falta(p.title, 'Falta el título.'),
        ...falta(p.photos.length > 0, 'Falta al menos una foto.'),
        ...falta(p.traits.length > 0, 'Falta marcar qué mirar primero: ojos y cejas, piel o labios.'),
        ...falta(p.crafts.length > 0, 'Falta marcar qué hiciste vos: maquillaje, peinado o cejas.'),
        ...falta(!p.embargo || p.embargo <= today(), `Tiene fecha de salida: se puede publicar desde el ${p.embargo && formatDay(p.embargo).replace(',', '')}.`),
        ...falta(p.credits.every((c) => !c.visible || (c.role && (c.name || c.account))), 'Hay un crédito visible sin nombre o sin rol.'),
        // Un crédito visible de peinado de otra persona contradice que lo hizo Jenny.
        ...falta(!p.crafts.includes('hair') || !p.credits.some((c) => /pelo|peinad|hair/i.test(c.role) && !/jenny/i.test(c.name ?? '') && (c.name || c.account)), 'Marcaste que hiciste el peinado, pero hay otra persona acreditada en peinado.'),
      ];
    }
    case 'categoria': return falta((data as Category).name, 'Falta el nombre.');
    case 'servicio': {
      const s = data as Service;
      return [...falta(s.name, 'Falta el nombre.'), ...falta(s.heading, 'Falta el título de la página.'), ...falta(s.lead, 'Falta la bajada.')];
    }
    case 'pregunta': {
      const f = data as Faq;
      return [...falta(f.question, 'Falta la pregunta.'), ...falta(f.answer, 'Falta la respuesta.')];
    }
    case 'testimonio': {
      const t = data as Testimonial;
      return [
        ...falta(t.author && t.text, 'Faltan el nombre o el texto.'),
        ...falta(t.authorized && t.permissionNote, 'Un comentario público no es un permiso: anotá cómo y cuándo te dijo que sí.'),
      ];
    }
    case 'publicacion': {
      const p = data as Post;
      return [
        ...falta(p.url && /^https:\/\/(www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel)\/[\w-]+/.test(p.url), 'Pegá el enlace de la publicación o del reel.'),
        ...falta(p.photo, 'Falta la foto de tapa.'),
      ];
    }
    case 'pagina': return [];
    case 'ajuste': return [];
  }
  return [];
}

/** Lo que quedó a medio borrar de un enlace se leería tal cual en el sitio; y si nombra un trabajo que ya no está, la oración desaparece sin avisar. */
export const linkProblems = (key: PageKey, page: Page, existe: (clave: string) => boolean): string[] => PAGES[key].fields.filter((f) => f.links).flatMap((f) => {
  const t = page.fields[f.id] ?? '';
  if (/[[\]]/.test(sinEnlaces(t))) return [`En «${f.label}» quedó un corchete suelto: borralo, o volvé a unir esas palabras con el trabajo.`];
  return nombrados(t).every(existe) ? [] : [`«${f.label}» nombra un trabajo que ya no está: sacá ese enlace o unilo con otro.`];
});

/** Los campos obligatorios de una página fija que quedaron vacíos. */
export const missingPageFields = (key: PageKey, page: Page): string[] =>
  PAGES[key].fields.filter((f) => f.kind !== 'foto' && f.required && !page.fields[f.id]?.trim()).map((f) => `Falta «${f.label}».`);
