// Circuito de una consulta: entra desde el sitio (o la carga Jenny), se atiende en el panel y deja historia.
import 'server-only';
import { createHash, randomInt } from 'node:crypto';
import { and, desc, eq, gt, inArray, like, ne, notInArray, or, sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { z } from 'zod';
import { type Executor, getDb } from '@/db/client';
import { type Attribution, bookings, inquiries, inquiryEvents, rateLimits, siteEvents } from '@/db/schema';
import { type InquiryInput, normalizePhone, readContact } from '@/domain/consultas';
import { CURRENCIES, INQUIRY_STATUSES, type InquiryKind, type InquiryStatus, OPEN_INQUIRY_STATUSES, SOURCES, type Source } from '@/domain/estados';
import { findCode, newCode } from '@/domain/mensajes';
import { fail, fromIssues, ok, type Result } from '@/domain/resultado';
import { classifySource } from '@/lib/atribucion';
import { isValidDate } from '@/lib/fechas';
import { audit, type Actor } from './auditoria';

export type InquiryRow = typeof inquiries.$inferSelect;

// ───────────────────────── entrada desde el sitio ─────────────────────────

const MINUTOS_REPETICION = 10;
/** Menos que esto entre abrir el formulario y enviarlo no es una persona. */
const MS_MINIMO = 2_500;

function esSospechosa(input: InquiryInput, now: Date): boolean {
  if (input.website !== '' || !input.startedAt) return true;
  // `startedAt` lo pone el reloj del celular. Si está adelantado, la cuenta da negativa y no dice nada.
  const transcurrido = now.getTime() - input.startedAt;
  return transcurrido >= 0 && transcurrido < MS_MINIMO;
}

/** Solo lo que sirve para medir: sin vacíos, la página sin parámetros y el origen como dominio. */
export function cleanAttribution(a: Attribution): Attribution {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(a)) { const valor = typeof v === 'string' ? v.trim() : ''; if (valor) out[k] = valor; }
  if (out.landing) out.landing = out.landing.startsWith('/') ? out.landing.split(/[?#]/)[0]! : '';
  if (out.referrer) out.referrer = out.referrer.replace(/^https?:\/\//, '').split(/[/?#]/)[0]!.toLowerCase();
  if (out.firstSeenAt && Number.isNaN(Date.parse(out.firstSeenAt))) delete out.firstSeenAt;
  for (const k of ['landing', 'referrer']) if (!out[k]) delete out[k];
  return out as Attribution;
}

async function codigoLibre(tx: Executor): Promise<string> {
  for (;;) {
    const ref = newCode((max) => randomInt(max));
    const [existe] = await tx.select({ id: inquiries.id }).from(inquiries).where(eq(inquiries.ref, ref));
    if (!existe) return ref;
  }
}

/** Lo que entra en el aviso a Jenny: nada que identifique a la persona. */
export interface InquiryNotice { id: string; kind: InquiryKind; eventDate: string | null }

/**
 * Guarda una consulta ya validada. `ipHash` es la huella diaria de la IP: solo se usa para reconocer el mismo
 * envío repetido (doble toque, reintento de la red), que recibe el mismo código. `notice` viene cuando
 * corresponde avisarle a Jenny.
 */
/** `demasiadas`: entraron muchas en poco tiempo. Se guarda, pero va con las sospechosas y no hace sonar el teléfono. */
export async function createInquiry(input: InquiryInput, ctx: { ipHash: string; now?: Date; demasiadas?: boolean }): Promise<{ ref: string; measure: boolean; notice: InquiryNotice | null }> {
  const now = ctx.now ?? new Date();
  const sospechosa = ctx.demasiadas || esSospechosa(input, now);
  const attribution = cleanAttribution(input.attribution);
  const produccion = input.kind === 'produccion';
  const contacto = produccion ? { phone: input.phone, email: input.email, instagram: null } : readContact(input.contact);
  const { startedAt: _, website: __, attribution: ___, code: ____, ...contenido } = input;
  const huella = createHash('sha256').update(JSON.stringify([ctx.ipHash, contenido])).digest('hex').slice(0, 32);

  return getDb().transaction(async (tx) => {
    // El segundo pedido igual espera al primero.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${huella}))`);
    const [repetida] = await tx.select({ key: rateLimits.key }).from(rateLimits)
      .where(and(like(rateLimits.key, `dup:${huella}:%`), gt(rateLimits.windowStart, new Date(now.getTime() - MINUTOS_REPETICION * 60_000))));
    if (repetida) return { ref: repetida.key.split(':')[2]!, measure: false, notice: null };

    const ref = await codigoLibre(tx);
    const [fila] = await tx.insert(inquiries).values({
      ref, kind: input.kind, eventDate: input.date, location: produccion ? input.location : input.zone,
      people: produccion ? input.people : null, message: input.detail, page: input.page.slice(0, 120) || null,
      brief: { services: input.services, ...(input.reference ? { reference: input.reference } : {}), ...(produccion ? { type: input.type, dateTbd: input.dateTbd, duration: input.duration, ...(input.company ? { company: input.company } : {}) } : {}) },
      contactName: input.name, contactPhone: normalizePhone(contacto.phone) ?? contacto.phone, contactEmail: contacto.email, contactInstagram: contacto.instagram,
      source: classifySource(attribution), attribution, suspicious: sospechosa,
      receivedAt: now, privacyAcceptedAt: now, createdAt: now, statusChangedAt: now,
    }).returning({ id: inquiries.id });
    await tx.insert(inquiryEvents).values({ inquiryId: fila!.id, toStatus: 'nueva', createdAt: now });
    await tx.insert(rateLimits).values({ key: `dup:${huella}:${ref}`, windowStart: now });
    return { ref, measure: !sospechosa, notice: sospechosa ? null : { id: fila!.id, kind: input.kind, eventDate: input.date } };
  });
}

// ───────────────────────── panel: listado y detalle ─────────────────────────

/** Para comparar sin acentos ni mayúsculas, en JavaScript y en SQL (sin extensiones de la base). */
const plain = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const plainSql = (column: SQLWrapper) => sql`translate(lower(coalesce(${column}, '')), 'áéíóúüñàèìòù', 'aeiouunaeiou')`;
const patron = (q: string) => `%${plain(q).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export const INQUIRY_VIEWS = ['abiertas', 'confirmadas', 'cerradas', 'sospechosas'] as const;
export type InquiryView = (typeof INQUIRY_VIEWS)[number];
export interface InquiryItem {
  id: string; ref: string; kind: InquiryKind; status: InquiryStatus; name: string | null; eventDate: string | null; location: string | null;
  company: string | null; type: string | null; services: string[]; people: number | null; source: Source; createdAt: Date; suspicious: boolean;
}
const item = (r: InquiryRow): InquiryItem => ({
  id: r.id, ref: r.ref, kind: r.kind, status: r.status, name: r.contactName, eventDate: r.eventDate, location: r.location, company: r.brief.company ?? null,
  type: r.brief.type ?? null, services: r.brief.services ?? [], people: r.people, source: r.source, createdAt: r.createdAt, suspicious: r.suspicious,
});
const POR_PAGINA = 40;

export async function listInquiries(filters: { view?: string; q?: string; page?: number } = {}): Promise<{ items: InquiryItem[]; more: boolean; counts: Record<InquiryView, number> }> {
  const vista: InquiryView = INQUIRY_VIEWS.find((v) => v === filters.view) ?? 'abiertas';
  const pagina = Math.max(1, Math.min(500, Math.trunc(filters.page ?? 1) || 1));
  const db = getDb();
  const abiertas = [...OPEN_INQUIRY_STATUSES] as InquiryStatus[];
  const condicion: Record<InquiryView, SQL | undefined> = {
    abiertas: and(eq(inquiries.suspicious, false), inArray(inquiries.status, abiertas)),
    confirmadas: and(eq(inquiries.suspicious, false), eq(inquiries.status, 'confirmada')),
    cerradas: and(eq(inquiries.suspicious, false), inArray(inquiries.status, ['realizada', 'descartada'])),
    sospechosas: and(eq(inquiries.suspicious, true), ne(inquiries.status, 'descartada')),
  };
  const q = filters.q?.trim().slice(0, 80);
  // Una búsqueda mira todas las consultas, no solo la pestaña abierta.
  const busqueda = q ? or(
    ...[inquiries.contactName, inquiries.contactEmail, inquiries.contactInstagram, inquiries.location, inquiries.message, inquiries.notes, sql`${inquiries.brief}->>'company'`].map((c) => sql`${plainSql(c)} like ${patron(q)}`),
    eq(inquiries.ref, q.toUpperCase().replace(/^P-/, '')),
    ...(q.replace(/\D/g, '').length >= 6 ? [sql`regexp_replace(coalesce(${inquiries.contactPhone}, ''), '\\D', '', 'g') like ${`%${q.replace(/\D/g, '').replace(/^(549|54|0)/, '')}%`}`] : []),
  ) : undefined;
  // Las que tienen fecha próxima, primero; después, por llegada.
  const filas = await db.select().from(inquiries).where(busqueda ?? condicion[vista])
    .orderBy(...(vista === 'confirmadas' && !busqueda ? [sql`${inquiries.eventDate} asc nulls last`] : []), desc(inquiries.createdAt)).limit(POR_PAGINA + 1).offset((pagina - 1) * POR_PAGINA);
  const [cuenta] = await db.select(Object.fromEntries(INQUIRY_VIEWS.map((v) => [v, sql<number>`count(*) filter (where ${condicion[v]})`.mapWith(Number)])) as Record<InquiryView, SQL<number>>).from(inquiries);
  return { items: filas.slice(0, POR_PAGINA).map(item), more: filas.length > POR_PAGINA, counts: cuenta! };
}

export interface InquiryDetail { inquiry: InquiryRow; events: Array<{ id: string; at: Date; from: InquiryStatus | null; to: InquiryStatus | null; note: string | null }>; others: InquiryItem[] }

const esId = (id: string) => z.uuid().safeParse(id).success;

/**
 * Todas las consultas de la misma persona: por teléfono, mail o Instagram, y de una a la otra. Si una vez escribió con el
 * mail y otra con el teléfono, y hay una tercera con los dos, son las tres.
 */
async function samePerson(id: string, tx: Executor = getDb()): Promise<string[]> {
  const r = await tx.execute<{ id: string }>(sql`with recursive suyas as (
      select id, contact_phone, lower(contact_email) as mail, lower(contact_instagram) as ig from inquiries where id = ${id}
      union
      select i.id, i.contact_phone, lower(i.contact_email), lower(i.contact_instagram) from inquiries i join suyas s
        on i.contact_phone = s.contact_phone or lower(i.contact_email) = s.mail or lower(i.contact_instagram) = s.ig
    ) select distinct id from suyas`);
  return r.rows.map((f) => f.id);
}
export async function getInquiry(id: string): Promise<InquiryDetail | null> {
  if (!esId(id)) return null;
  const db = getDb();
  const [inquiry] = await db.select().from(inquiries).where(eq(inquiries.id, id));
  if (!inquiry) return null;
  const events = await db.select({ id: inquiryEvents.id, at: inquiryEvents.createdAt, from: inquiryEvents.fromStatus, to: inquiryEvents.toStatus, note: inquiryEvents.note })
    .from(inquiryEvents).where(eq(inquiryEvents.inquiryId, id)).orderBy(desc(inquiryEvents.createdAt));
  const suyas = (await samePerson(id)).filter((x) => x !== id);
  const others = suyas.length ? (await db.select().from(inquiries).where(inArray(inquiries.id, suyas)).orderBy(desc(inquiries.createdAt)).limit(20)).map(item) : [];
  return { inquiry, events, others };
}

// ───────────────────────── panel: cambios ─────────────────────────

const NO_ESTA = fail('no_encontrado', 'Esa consulta ya no existe.');
const corto = (max: number) => z.string().trim().max(max, `Hasta ${max} letras.`).nullable().transform((v) => v || null);
const fecha = z.string().nullable().transform((v) => v || null).refine((v) => v === null || isValidDate(v), 'Revisá la fecha.');

export const inquiryFieldsSchema = z.object({
  contactName: corto(80), contactPhone: corto(40), contactEmail: corto(160).refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Revisá el email.'), contactInstagram: corto(60),
  eventDate: fecha, location: corto(120), people: z.coerce.number().int().min(1, 'Un número entre 1 y 500.').max(500, 'Un número entre 1 y 500.').nullable(), message: corto(2000), notes: corto(4000),
  quoteAmount: z.coerce.number().min(0, 'Revisá el importe.').max(999_999_999, 'Revisá el importe.').nullable(), quoteCurrency: z.enum(CURRENCIES), quoteDetail: corto(600), quoteValidUntil: fecha,
  source: z.enum(SOURCES),
}).partial();

export async function changeStatus(actor: Actor, id: string, status: InquiryStatus, note?: string | null): Promise<Result> {
  if (!esId(id)) return NO_ESTA;
  return getDb().transaction(async (tx) => {
    const [antes] = await tx.select().from(inquiries).where(eq(inquiries.id, id)).for('update');
    if (!antes) return NO_ESTA;
    if (antes.status === status && !note?.trim()) return ok(undefined);
    const ahora = new Date();
    if (antes.status !== status) {
      // Mover una sospechosa es decir que era de verdad.
      await tx.update(inquiries).set({ status, statusChangedAt: ahora, receivedAt: antes.receivedAt ?? ahora, ...(status !== 'descartada' ? { suspicious: false } : {}) }).where(eq(inquiries.id, id));
    }
    await tx.insert(inquiryEvents).values({ inquiryId: id, actorId: actor.userId, fromStatus: antes.status === status ? null : antes.status, toStatus: antes.status === status ? null : status, note: note?.trim().slice(0, 1000) || null });
    await audit({ actor, action: 'consulta.estado', entity: 'inquiry', entityId: id, detail: { de: antes.status, a: status } }, tx);
    return ok(undefined);
  });
}

export async function updateInquiry(actor: Actor, id: string, input: unknown): Promise<Result> {
  if (!esId(id)) return NO_ESTA;
  const parsed = inquiryFieldsSchema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const cambios = { ...parsed.data, ...(parsed.data.contactPhone ? { contactPhone: normalizePhone(parsed.data.contactPhone) ?? parsed.data.contactPhone } : {}), ...(parsed.data.contactInstagram ? { contactInstagram: readContact(parsed.data.contactInstagram).instagram } : {}) };
  if (Object.keys(cambios).length === 0) return ok(undefined);
  const [fila] = await getDb().update(inquiries).set(cambios).where(eq(inquiries.id, id)).returning({ id: inquiries.id });
  if (!fila) return NO_ESTA;
  await audit({ actor, action: 'consulta.editar', entity: 'inquiry', entityId: id, detail: { campos: Object.keys(cambios) } });
  return ok(undefined);
}

const manualSchema = inquiryFieldsSchema.extend({
  /** El mensaje pegado tal como llegó: si trae el código del sitio, dice de qué página y de qué campaña vino. */
  pasted: corto(3000).optional(), services: z.array(z.string().max(20)).max(4).default([]), production: z.boolean().default(false),
});
/** Una consulta que llegó por WhatsApp, por Instagram o por una recomendación. */
export async function createManualInquiry(actor: Actor, input: unknown): Promise<Result<{ id: string }>> {
  const parsed = manualSchema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const { pasted, services, production, ...campos } = parsed.data;
  if (!campos.contactName && !campos.contactPhone && !campos.contactInstagram && !pasted) return fail('validacion', 'Escribí al menos el nombre o pegá el mensaje.', { contactName: 'Escribí el nombre o pegá el mensaje.' });
  return getDb().transaction(async (tx) => {
    const codigo = pasted ? findCode(pasted) : null;
    const [visita] = codigo ? await tx.select().from(siteEvents).where(eq(siteEvents.code, codigo)).orderBy(desc(siteEvents.createdAt)).limit(1) : [];
    const [usado] = codigo ? await tx.select({ id: inquiries.id }).from(inquiries).where(eq(inquiries.ref, codigo)) : [];
    if (usado) return fail('repetida', 'Ese mensaje ya está cargado: es la misma consulta.');
    const [fila] = await tx.insert(inquiries).values({
      ...campos, contactPhone: normalizePhone(campos.contactPhone) ?? campos.contactPhone, contactInstagram: campos.contactInstagram ? readContact(campos.contactInstagram).instagram : null,
      ref: codigo ?? await codigoLibre(tx), kind: production ? 'produccion' : 'manual', status: 'contactada', message: campos.message ?? pasted ?? null, brief: { services }, page: visita?.path ?? null,
      source: visita?.source ?? campos.source ?? (campos.contactInstagram ? 'instagram' : 'directo'), attribution: { ...(visita?.campaign ? { utmCampaign: visita.campaign } : {}), ...visita?.adClick }, receivedAt: new Date(),
    }).returning({ id: inquiries.id });
    await tx.insert(inquiryEvents).values({ inquiryId: fila!.id, actorId: actor.userId, toStatus: 'contactada', note: 'Cargada a mano' });
    await audit({ actor, action: 'consulta.cargar', entity: 'inquiry', entityId: fila!.id }, tx);
    return ok({ id: fila!.id });
  });
}

/** Marca varias sospechosas como basura, o las rescata. */
export async function resolveSuspicious(actor: Actor, id: string, real: boolean): Promise<Result> {
  return changeStatus(actor, id, real ? 'nueva' : 'descartada', real ? 'Era una consulta de verdad' : null).then(async (r) => {
    if (r.ok && real) await getDb().update(inquiries).set({ suspicious: false }).where(eq(inquiries.id, id));
    return r;
  });
}

// ───────────────────────── datos personales ─────────────────────────

/** Lo que identifica a la persona se borra; queda lo que sirve para contar. */
const ANONIMA = { contactName: null, contactPhone: null, contactEmail: null, contactInstagram: null, message: null, notes: null, location: null, quoteDetail: null };
const sinPersona = sql`brief - 'company' - 'reference'`;
const soloCampana = sql`coalesce((select jsonb_object_agg(key, value) from jsonb_each(attribution) where key in ('utmSource', 'utmMedium', 'utmCampaign')), '{}'::jsonb)`;

/** El trabajo anotado desde una consulta lleva su nombre y su lugar: se borran con ella. Queda el horario. */
const limpiarAgenda = (tx: Executor, ids: string[]) => tx.update(bookings).set({ title: 'Trabajo sin datos', location: null, notes: null }).where(inArray(bookings.inquiryId, ids));

/** Pedido de supresión: borra los datos de todas las consultas de esa persona, también en la agenda que salió de ellas. */
export async function erasePerson(actor: Actor, id: string): Promise<Result<{ erased: number }>> {
  if (!esId(id)) return NO_ESTA;
  const ids = await getDb().transaction(async (tx) => {
    const ids = await samePerson(id, tx);
    if (ids.length === 0) return ids;
    await tx.update(inquiries).set({ ...ANONIMA, brief: sinPersona, attribution: soloCampana }).where(inArray(inquiries.id, ids));
    await tx.update(inquiryEvents).set({ note: null }).where(inArray(inquiryEvents.inquiryId, ids));
    await limpiarAgenda(tx, ids);
    await audit({ actor, action: 'consulta.suprimir', entity: 'inquiry', entityId: id, detail: { cantidad: ids.length } }, tx);
    return ids;
  });
  return ids.length ? ok({ erased: ids.length }) : NO_ESTA;
}

/** Meses que se conservan los datos de una consulta que no terminó en un trabajo. */
export const RETENTION_MONTHS = 12;
export async function anonymizeOld(now = new Date()): Promise<number> {
  const limite = new Date(now);
  limite.setUTCMonth(limite.getUTCMonth() - RETENTION_MONTHS);
  const filas = await getDb().transaction(async (tx) => {
    const r = await tx.update(inquiries).set({ ...ANONIMA, brief: sinPersona, attribution: soloCampana, updatedAt: sql`${inquiries.updatedAt}` })
      .where(and(notInArray(inquiries.status, ['confirmada', 'realizada']), sql`greatest(${inquiries.updatedAt}, ${inquiries.statusChangedAt}) < ${limite}`,
        sql`coalesce(${inquiries.contactName}, ${inquiries.contactPhone}, ${inquiries.contactEmail}, ${inquiries.contactInstagram}, ${inquiries.message}, ${inquiries.notes}, ${inquiries.location}) is not null`))
      .returning({ id: inquiries.id });
    if (r.length) {
      const ids = r.map((x) => x.id);
      await tx.update(inquiryEvents).set({ note: null }).where(inArray(inquiryEvents.inquiryId, ids));
      await limpiarAgenda(tx, ids);
    }
    return r;
  });
  return filas.length;
}

export const INQUIRY_STATUS_SCHEMA = z.enum(INQUIRY_STATUSES);
