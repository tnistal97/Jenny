// Estados y catálogos cerrados. Única fuente: los usan la base (enums de PostgreSQL), las validaciones,
// la API y las pantallas. Si se agrega un valor, hace falta una migración.

// ───────────────────────── contenido ─────────────────────────

/** Lo que se edita desde el panel. Cada tipo tiene su esquema en src/domain/contenido.ts. */
export const DOCUMENT_KINDS = ['proyecto', 'categoria', 'servicio', 'pagina', 'pregunta', 'testimonio', 'publicacion', 'ajuste'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/**
 * Una foto necesita dos permisos: el de quien aparece y el de quien la sacó. Que la modelo diga que sí no
 * habilita la foto de un fotógrafo, y el permiso de la foto no es permiso para mostrar su nombre.
 */
export const SUBJECT_PERMISSIONS = ['pendiente', 'autorizada', 'no_aparece', 'rechazada'] as const;
export type SubjectPermission = (typeof SUBJECT_PERMISSIONS)[number];
export const SUBJECT_PERMISSION_LABEL: Record<SubjectPermission, string> = {
  pendiente: 'Falta preguntarle', autorizada: 'Dijo que sí', no_aparece: 'No se ve a nadie', rechazada: 'Dijo que no',
};
export const AUTHOR_PERMISSIONS = ['pendiente', 'autorizada', 'propia', 'rechazada'] as const;
export type AuthorPermission = (typeof AUTHOR_PERMISSIONS)[number];
export const AUTHOR_PERMISSION_LABEL: Record<AuthorPermission, string> = {
  pendiente: 'Falta preguntarle', autorizada: 'Dijo que sí', propia: 'La saqué yo', rechazada: 'Dijo que no',
};

/** Lo que decide si una foto se puede mostrar. La misma regla está en la base (vista publishable_photos). */
export interface PhotoPermission {
  subject: SubjectPermission;
  author: AuthorPermission;
  /** Ya estaba publicada en el sitio anterior: se muestra hasta esta fecha mientras se consigue la constancia. */
  provisionalUntil: string | null;
  /** Se veía en la primera versión del sitio y quien es dueño decidió seguir mostrándola: por qué y cuándo. No es un permiso. */
  ownerDecision?: string | null;
  retired: boolean;
}
export function canShowPhoto(p: PhotoPermission, today: string): boolean {
  if (p.retired || p.subject === 'rechazada' || p.author === 'rechazada') return false;
  return isFullyAllowed(p) || !!p.ownerDecision || (p.provisionalUntil !== null && p.provisionalUntil >= today);
}

/** Días que puede mostrarse, como máximo, una foto que ya estaba publicada mientras se consigue el permiso. */
export const PROVISIONAL_MAX_DAYS = 30;
export const isFullyAllowed = (p: Pick<PhotoPermission, 'subject' | 'author'>) => (p.subject === 'autorizada' || p.subject === 'no_aparece') && (p.author === 'autorizada' || p.author === 'propia');

// ───────────────────────── consultas ─────────────────────────

/**
 * - clienta: consulta particular desde el sitio.
 * - produccion: pedido de una marca, productora, agencia, fotógrafo o creadora.
 * - manual: la cargó Jenny (llegó por Instagram, por WhatsApp o por una recomendación).
 */
export const INQUIRY_KINDS = ['clienta', 'produccion', 'manual'] as const;
export type InquiryKind = (typeof INQUIRY_KINDS)[number];
export const INQUIRY_KIND_LABEL: Record<InquiryKind, string> = { clienta: 'Clienta', produccion: 'Producción', manual: 'Cargada a mano' };

export const INQUIRY_STATUSES = ['nueva', 'contactada', 'presupuestada', 'confirmada', 'realizada', 'descartada'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export const INQUIRY_STATUS_LABEL: Record<InquiryStatus, string> = {
  nueva: 'Nueva', contactada: 'En conversación', presupuestada: 'Presupuestada', confirmada: 'Confirmada', realizada: 'Realizada', descartada: 'No avanzó',
};
/** Estados en los que la consulta todavía necesita algo de Jenny. */
export const OPEN_INQUIRY_STATUSES: readonly InquiryStatus[] = ['nueva', 'contactada', 'presupuestada'];

export const PRODUCTION_TYPES = ['fotografia', 'editorial', 'campana', 'lookbook', 'video', 'contenido', 'desfile', 'evento', 'otro'] as const;
export type ProductionType = (typeof PRODUCTION_TYPES)[number];
export const PRODUCTION_TYPE_LABEL: Record<ProductionType, string> = {
  fotografia: 'Sesión de fotos', editorial: 'Editorial', campana: 'Campaña', lookbook: 'Lookbook o catálogo', video: 'Video o publicidad',
  contenido: 'Contenido para redes', desfile: 'Desfile', evento: 'Evento', otro: 'Otro',
};

export const CRAFTS = ['makeup', 'hair', 'brows'] as const;
export type Craft = (typeof CRAFTS)[number];
export const CRAFT_LABEL: Record<Craft, string> = { makeup: 'Makeup', hair: 'Hair', brows: 'Brows' };

/**
 * Qué mirar primero en un trabajo. Se ve en la foto y no dice quién hizo qué: que una ceja se luzca no
 * prueba que Jenny haga diseño de cejas. Por eso no se mezcla con el oficio.
 */
export const TRAITS = ['ojos', 'piel', 'labios'] as const;
export type Trait = (typeof TRAITS)[number];
export const TRAIT_LABEL: Record<Trait, string> = { ojos: 'Ojos y cejas', piel: 'Piel', labios: 'Labios' };

/** Canal comercial de la consulta. Se deduce de la atribución o lo elige Jenny. */
export const SOURCES = ['google_ads', 'google_organico', 'instagram', 'tiktok', 'facebook', 'recomendacion', 'directo', 'otro'] as const;
export type Source = (typeof SOURCES)[number];
export const SOURCE_LABEL: Record<Source, string> = {
  google_ads: 'Google Ads', google_organico: 'Google (sin anuncio)', instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook',
  recomendacion: 'Recomendación', directo: 'Entró directo', otro: 'Otro',
};

/**
 * Señales de contacto, sin datos personales. Un clic no es una consulta ni una contratación. Las vistas no se
 * guardan: cada escritura suelta mantiene despierta la base cinco minutos y agotaría su plan gratis.
 */
export const SITE_EVENT_TYPES = ['whatsapp_click', 'instagram_click', 'tiktok_click', 'email_click', 'formulario_inicio', 'consulta_enviada'] as const;
export type SiteEventType = (typeof SITE_EVENT_TYPES)[number];

// ───────────────────────── agenda ─────────────────────────

/**
 * En producciones es normal guardar una fecha para más de un pedido hasta que uno confirma: las
 * tentativas se pueden superponer entre sí; dos confirmadas, no.
 */
export const BOOKING_STATUSES = ['tentativa', 'confirmada', 'realizada', 'cancelada'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = { tentativa: 'Tentativa', confirmada: 'Confirmada', realizada: 'Realizada', cancelada: 'Cancelada' };

export const CURRENCIES = ['ARS', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];

// ───────────────────────── acceso ─────────────────────────

/** `soporte` mantiene el sitio y no ve consultas ni agenda. */
export const ADMIN_ROLES = ['duena', 'soporte'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
