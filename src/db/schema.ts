// Esquema de la base (PostgreSQL 16). Convenciones:
// - Los instantes van en timestamptz. Las fechas de evento, en date: son días del calendario de Jenny.
// - El contenido editable vive como documentos (borrador y publicado). Las personas, las fotos y la agenda,
//   en tablas propias, porque ahí hay reglas que la base tiene que hacer cumplir aunque falle el código.
import { sql } from 'drizzle-orm';
import {
  bigserial, boolean, check, date, index, integer, jsonb, numeric, pgEnum, pgTable, primaryKey, real, smallint, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';
import {
  ADMIN_ROLES, AUTHOR_PERMISSIONS, BOOKING_STATUSES, CURRENCIES, DOCUMENT_KINDS, INQUIRY_KINDS, INQUIRY_STATUSES, SITE_EVENT_TYPES, SOURCES, SUBJECT_PERMISSIONS,
} from '../domain/estados';

const id = () => uuid('id').primaryKey().defaultRandom();
const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const createdAt = () => instant('created_at').notNull().defaultNow();
const updatedAt = () => instant('updated_at').notNull().defaultNow().$onUpdate(() => new Date());
const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });

export const documentKindEnum = pgEnum('document_kind', DOCUMENT_KINDS);
export const subjectPermissionEnum = pgEnum('subject_permission', SUBJECT_PERMISSIONS);
export const authorPermissionEnum = pgEnum('author_permission', AUTHOR_PERMISSIONS);
export const adminRoleEnum = pgEnum('admin_role', ADMIN_ROLES);
export const inquiryKindEnum = pgEnum('inquiry_kind', INQUIRY_KINDS);
export const inquiryStatusEnum = pgEnum('inquiry_status', INQUIRY_STATUSES);
export const bookingStatusEnum = pgEnum('booking_status', BOOKING_STATUSES);
export const currencyEnum = pgEnum('currency', CURRENCIES);
export const sourceEnum = pgEnum('source_channel', SOURCES);
export const siteEventEnum = pgEnum('site_event_type', SITE_EVENT_TYPES);

// ───────────────────────── acceso al panel ─────────────────────────

export const adminUsers = pgTable(
  'admin_users',
  {
    id: id(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    /** `soporte` mantiene el sitio y no ve consultas ni agenda. */
    role: adminRoleEnum('role').notNull().default('duena'),
    /** scrypt con sal propia. Nulo hasta que la persona elige su contraseña desde la invitación. */
    passwordHash: text('password_hash'),
    /** Segundo factor (códigos de la app Contraseñas del iPhone). Cifrado con APP_SECRET. */
    totpSecret: text('totp_secret'),
    totpEnabledAt: instant('totp_enabled_at'),
    /** Último código usado: el mismo no sirve dos veces. */
    totpLastStep: integer('totp_last_step'),
    /** Huellas de los códigos de recuperación que quedan sin usar. */
    recoveryCodes: jsonb('recovery_codes').$type<string[]>().notNull().default([]),
    disabledAt: instant('disabled_at'),
    lastLoginAt: instant('last_login_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('admin_users_email_unico').on(sql`lower(${t.email})`)],
);

export const adminSessions = pgTable(
  'admin_sessions',
  {
    id: id(),
    userId: uuid('user_id').notNull().references(() => adminUsers.id, { onDelete: 'cascade' }),
    /** SHA-256 del token. El token solo vive en la cookie. */
    tokenHash: text('token_hash').notNull().unique(),
    /** Pasó la contraseña y falta el segundo factor: no abre nada todavía. */
    mfaPending: boolean('mfa_pending').notNull().default(false),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    lastSeenAt: instant('last_seen_at').notNull().defaultNow(),
    expiresAt: instant('expires_at').notNull(),
  },
  (t) => [index('admin_sessions_user').on(t.userId)],
);

/** Enlaces de un solo uso para elegir la contraseña: la primera vez o si se la olvida. */
export const adminInvites = pgTable('admin_invites', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => adminUsers.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: instant('expires_at').notNull(),
  usedAt: instant('used_at'),
  createdAt: createdAt(),
});

/** Celulares que aceptaron recibir avisos de consultas nuevas. */
export const pushSubscriptions = pgTable('push_subscriptions', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => adminUsers.id, { onDelete: 'cascade' }),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  device: text('device'),
  createdAt: createdAt(),
  lastSuccessAt: instant('last_success_at'),
});

/** Límite de intentos por clave (ingreso, formularios). Ventana fija. Vive en la base porque cada función tiene su propia memoria. */
export const rateLimits = pgTable(
  'rate_limits',
  { key: text('key').notNull(), windowStart: instant('window_start').notNull(), count: integer('count').notNull().default(1) },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] }), index('rate_limits_window').on(t.windowStart)],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    actorId: uuid('actor_id').references(() => adminUsers.id, { onDelete: 'set null' }),
    /** Verbo corto: "proyecto.publicar", "foto.autorizar", "ingreso.fallido". */
    action: text('action').notNull(),
    entity: text('entity'),
    entityId: text('entity_id'),
    /** Sin contraseñas, tokens ni datos de contacto de clientas. */
    detail: jsonb('detail').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index('audit_log_fecha').on(t.createdAt), index('audit_log_entidad').on(t.entity, t.entityId)],
);

// ───────────────────────── contenido ─────────────────────────

/**
 * Todo lo que se edita desde el panel. `draft` es lo que se está escribiendo; `published`, lo que ve el
 * público. Publicar copia uno en el otro y guarda una versión. Las formas están en src/domain/contenido.ts.
 */
export const documents = pgTable(
  'documents',
  {
    id: id(),
    kind: documentKindEnum('kind').notNull(),
    /** Dirección en el sitio (proyectos, servicios, categorías) o clave fija (páginas, ajustes). */
    key: text('key').notNull(),
    position: integer('position').notNull().default(0),
    draft: jsonb('draft').$type<Record<string, unknown>>().notNull(),
    published: jsonb('published').$type<Record<string, unknown>>(),
    publishedAt: instant('published_at'),
    publishedBy: uuid('published_by').references(() => adminUsers.id, { onDelete: 'set null' }),
    /** Sube con cada guardado: si no coincide con la que vio quien edita, alguien guardó en el medio. */
    revision: integer('revision').notNull().default(1),
    /** Sale del sitio y de las listas, pero no se borra. */
    archivedAt: instant('archived_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('documents_clave_unica').on(t.kind, t.key),
    index('documents_orden').on(t.kind, t.position),
    check('documents_clave', sql`${t.key} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(${t.key}) <= 80`),
    check('documents_publicado', sql`(${t.published} is null) = (${t.publishedAt} is null)`),
    check('documents_papelera', sql`${t.archivedAt} is null or ${t.published} is null`),
  ],
);

export const documentVersions = pgTable(
  'document_versions',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    documentId: uuid('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
    data: jsonb('data').$type<Record<string, unknown>>().notNull(),
    actorId: uuid('actor_id').references(() => adminUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('document_versions_documento').on(t.documentId, t.id)],
);

/** Una dirección publicada que cambió sigue llevando a su lugar nuevo. */
export const redirects = pgTable('redirects', { fromPath: text('from_path').primaryKey(), toPath: text('to_path').notNull(), createdAt: createdAt() });

// ───────────────────────── fotos ─────────────────────────

export interface PhotoFile { width: number; height: number; avif: string; webp: string }
/** Una vista es la foto entera (`completa`) o un recorte de la misma toma. */
export interface PhotoView {
  id: string;
  /** Rectángulo sobre la foto derecha, en fracciones de 0 a 1. Nulo: la foto entera. */
  crop: { x: number; y: number; width: number; height: number } | null;
  name: string;
  alt: string;
  width: number;
  height: number;
  color: string;
  /** Hasta qué ancho en pantalla se ve nítida. Sin medir: dos tercios de su ancho. */
  sharp?: number;
  files: PhotoFile[];
}

export const photos = pgTable(
  'photos',
  {
    id: id(),
    /** Texto alternativo de la foto entera: obligatorio para mostrarla. */
    alt: text('alt'),
    /** Dónde está la cara, o lo más importante, en porcentaje. */
    focalX: smallint('focal_x').notNull().default(50),
    focalY: smallint('focal_y').notNull().default(35),
    /** Ancho de la cara, en fracción de la foto: las líneas de las notas la esquivan. */
    faceWidth: real('face_width'),
    views: jsonb('views').$type<PhotoView[]>().notNull().default([]),
    /** Foto base privada desde la que se generan las vistas. */
    masterFile: text('master_file'),
    /** JPEG de 1200 × 630 para compartir. */
    shareFile: text('share_file'),
    /** Huella del archivo que se subió, para reconocer una foto repetida. */
    hash: text('hash').unique(),
    width: integer('width'),
    height: integer('height'),
    sourceUrl: text('source_url'),
    subjectPermission: subjectPermissionEnum('subject_permission').notNull().default('pendiente'),
    authorPermission: authorPermissionEnum('author_permission').notNull().default('pendiente'),
    /** Privado: quién dijo que sí, por dónde y cuándo. */
    permissionNote: text('permission_note'),
    /** Ya estaba publicada en el sitio anterior: plazo para conseguir la constancia. */
    provisionalUntil: date('provisional_until', { mode: 'string' }),
    /** Se veía en la primera versión y se sigue mostrando por decisión de quien es dueño: por qué y cuándo. No reemplaza al permiso. */
    ownerDecision: text('owner_decision'),
    /** También permitieron usarla en anuncios: es otro permiso. */
    adsAllowed: boolean('ads_allowed').notNull().default(false),
    showsMinor: boolean('shows_minor').notNull().default(false),
    retiredAt: instant('retired_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('photos_constancia', sql`${t.permissionNote} is not null or (${t.subjectPermission} <> 'autorizada' and ${t.authorPermission} <> 'autorizada' and ${t.provisionalUntil} is null)`),
    check('photos_menores', sql`not ${t.showsMinor} or (${t.provisionalUntil} is null and ${t.subjectPermission} <> 'no_aparece')`),
    check('photos_foco', sql`${t.focalX} between 0 and 100 and ${t.focalY} between 0 and 100`),
  ],
);

/** Qué documento usa cada foto, en el borrador y en lo publicado. La completa la base (drizzle/0001): nadie la escribe a mano. */
export const documentPhotos = pgTable(
  'document_photos',
  {
    documentId: uuid('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
    photoId: uuid('photo_id').notNull().references(() => photos.id, { onDelete: 'restrict' }),
    side: text('side').$type<'draft' | 'published'>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.documentId, t.photoId, t.side] }), index('document_photos_foto').on(t.photoId)],
);

// ───────────────────────── personas, consultas y agenda ─────────────────────────

export interface Attribution {
  utmSource?: string; utmMedium?: string; utmCampaign?: string; utmTerm?: string; utmContent?: string;
  gclid?: string; gbraid?: string; wbraid?: string; fbclid?: string; ttclid?: string;
  /** Primera página que vio y de dónde venía (solo el dominio). */
  landing?: string; referrer?: string;
  /** Cuándo entró por primera vez, en ISO. */
  firstSeenAt?: string;
}

/** Lo que trae un anuncio de Google para reconocer su propio clic. */
export type AdClick = Pick<Attribution, 'gclid' | 'gbraid' | 'wbraid'>;

/** Lo propio de un pedido de producción. */
export interface ProductionBrief {
  type?: string; dateTbd?: boolean; services?: string[]; duration?: string; company?: string; reference?: string;
}

export const inquiries = pgTable(
  'inquiries',
  {
    id: id(),
    /** Código corto y legible que viaja en el mensaje: "G7KQ4X". */
    ref: text('ref').notNull().unique(),
    kind: inquiryKindEnum('kind').notNull(),
    status: inquiryStatusEnum('status').notNull().default('nueva'),
    /** Clave del servicio elegido, si eligió uno. */
    service: text('service'),
    eventDate: date('event_date', { mode: 'string' }),
    location: text('location'),
    people: integer('people'),
    brief: jsonb('brief').$type<ProductionBrief>().notNull().default({}),
    contactName: text('contact_name'),
    contactPhone: text('contact_phone'),
    contactEmail: text('contact_email'),
    contactInstagram: text('contact_instagram'),
    message: text('message'),
    /** Página desde la que escribió y proyecto que estaba mirando. */
    page: text('page'),
    /** Notas de Jenny. */
    notes: text('notes'),
    /** Presupuesto: importe, qué incluye y hasta cuándo vale. Interno; sale por WhatsApp. */
    quoteAmount: money('quote_amount'),
    quoteCurrency: currencyEnum('quote_currency').notNull().default('ARS'),
    quoteDetail: text('quote_detail'),
    quoteValidUntil: date('quote_valid_until', { mode: 'string' }),
    source: sourceEnum('source').notNull().default('directo'),
    attribution: jsonb('attribution').$type<Attribution>().notNull().default({}),
    /** El filtro antispam la marcó: no se muestra entre las nuevas. */
    suspicious: boolean('suspicious').notNull().default(false),
    /** Cuándo se supo que llegó de verdad: al guardarse un pedido, o cuando Jenny marca que recibió el WhatsApp. */
    receivedAt: instant('received_at'),
    privacyAcceptedAt: instant('privacy_accepted_at'),
    statusChangedAt: instant('status_changed_at').notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('inquiries_estado').on(t.status, t.createdAt),
    index('inquiries_telefono').on(t.contactPhone),
    index('inquiries_email').on(t.contactEmail),
    check('inquiries_personas', sql`${t.people} is null or ${t.people} between 1 and 500`),
  ],
);

/** Historia de cada consulta: cambios de estado y notas. */
export const inquiryEvents = pgTable(
  'inquiry_events',
  {
    id: id(),
    inquiryId: uuid('inquiry_id').notNull().references(() => inquiries.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => adminUsers.id, { onDelete: 'set null' }),
    fromStatus: inquiryStatusEnum('from_status'),
    toStatus: inquiryStatusEnum('to_status'),
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [index('inquiry_events_consulta').on(t.inquiryId, t.createdAt)],
);

export const bookings = pgTable(
  'bookings',
  {
    id: id(),
    status: bookingStatusEnum('status').notNull().default('tentativa'),
    /** Título privado para la agenda. */
    title: text('title').notNull(),
    inquiryId: uuid('inquiry_id').references(() => inquiries.id, { onDelete: 'set null' }),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    /** Preparación y traslado antes de empezar / después de terminar. */
    beforeMinutes: integer('before_minutes').notNull().default(0),
    afterMinutes: integer('after_minutes').notNull().default(0),
    /** Privado: nunca sale del panel. */
    location: text('location'),
    notes: text('notes'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('bookings_rango').on(t.startsAt, t.endsAt),
    check('bookings_rango_valido', sql`${t.endsAt} > ${t.startsAt}`),
    check('bookings_margenes', sql`${t.beforeMinutes} between 0 and 1440 and ${t.afterMinutes} between 0 and 1440`),
  ],
);

export const timeBlocks = pgTable(
  'time_blocks',
  {
    id: id(),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    /** Motivo privado: nunca sale del panel. */
    reason: text('reason'),
    createdAt: createdAt(),
  },
  (t) => [index('time_blocks_rango').on(t.startsAt, t.endsAt), check('time_blocks_rango_valido', sql`${t.endsAt} > ${t.startsAt}`)],
);

// ───────────────────────── medición propia ─────────────────────────

/** Interacciones del sitio, sin IP, sin navegador y sin datos personales. */
export const siteEvents = pgTable(
  'site_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    type: siteEventEnum('type').notNull(),
    path: text('path'),
    source: sourceEnum('source').notNull().default('directo'),
    campaign: text('campaign'),
    /** Código que viaja en el mensaje: permite saber qué campaña trajo una consulta que llegó por WhatsApp. */
    code: text('code'),
    /** Si vino de un anuncio de Google, el código de ese clic. Pasa a la consulta cuando Jenny la carga; acá se borra a los 90 días. */
    adClick: jsonb('ad_click').$type<AdClick>(),
    createdAt: createdAt(),
  },
  (t) => [index('site_events_tipo').on(t.type, t.createdAt), index('site_events_codigo').on(t.code)],
);
