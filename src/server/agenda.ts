// Agenda de Jenny: trabajos confirmados, fechas en opción y días que se reserva. Viene apagada. Con la agenda
// apagada no se muestra nada ni en el panel ni en el sitio; apagarla no borra lo cargado.
import 'server-only';
import { and, asc, eq, gt, lt, ne } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { bookings, inquiries, timeBlocks } from '@/db/schema';
import { computeMonth, type PublicAvailability } from '@/domain/agenda';
import { BOOKING_STATUSES } from '@/domain/estados';
import { fail, fromIssues, ok, type Result } from '@/domain/resultado';
import { addDays, addMonths, isValidDate, timeToMinute, toInstant, toLocal } from '@/lib/fechas';
import { audit, type Actor } from './auditoria';
import { getSite } from './sitio';

export type Booking = typeof bookings.$inferSelect;
export type Block = typeof timeBlocks.$inferSelect;

const dia = z.string().refine(isValidDate, 'Revisá la fecha.');
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Escribí la hora como 09:30.');
const corto = (max: number) => z.string().trim().max(max, `Hasta ${max} letras.`).nullable().default(null).transform((v) => v || null);

const bookingSchema = z.object({
  title: z.string().trim().min(1, 'Ponele un nombre para reconocerlo.').max(120, 'Hasta 120 letras.'),
  status: z.enum(BOOKING_STATUSES).default('tentativa'),
  date: dia, from: hora, to: hora,
  /** Preparación o traslado, en minutos. */
  before: z.coerce.number().int().min(0).max(1440).default(0), after: z.coerce.number().int().min(0).max(1440).default(0),
  location: corto(160), notes: corto(2000), inquiryId: z.uuid().nullable().default(null),
});
const blockSchema = z.object({ date: dia, until: dia.nullable().default(null), from: hora.nullable().default(null), to: hora.nullable().default(null), reason: corto(160) });

/** Si termina «antes» de empezar, termina al día siguiente: una fiesta de 21:00 a 02:00. */
const rango = (date: string, from: string, to: string) => {
  const [a, b] = [timeToMinute(from), timeToMinute(to)];
  return { startsAt: toInstant(date, a), endsAt: toInstant(date, b <= a ? b + 1440 : b) };
};
const chocan = (error: unknown) => (error as { cause?: { constraint?: string } }).cause?.constraint === 'bookings_sin_superposicion';

export async function saveBooking(actor: Actor, id: string | null, input: unknown): Promise<Result<{ id: string; overlaps: string[] }>> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const { date, from, to, before, after, ...b } = parsed.data;
  const r = rango(date, from, to);
  const valores = { ...b, ...r, beforeMinutes: before, afterMinutes: after };
  const db = getDb();
  try {
    const [fila] = id ? await db.update(bookings).set(valores).where(eq(bookings.id, id)).returning() : await db.insert(bookings).values(valores).returning();
    if (!fila) return fail('no_encontrado', 'Ese trabajo ya no está en la agenda.');
    await audit({ actor, action: id ? 'agenda.editar' : 'agenda.crear', entity: 'booking', entityId: fila.id, detail: { estado: fila.status } });
    // Una opción se puede superponer con otra: se avisa, no se impide.
    const cerca = await db.select({ title: bookings.title }).from(bookings)
      .where(and(ne(bookings.id, fila.id), ne(bookings.status, 'cancelada'), lt(bookings.startsAt, r.endsAt), gt(bookings.endsAt, r.startsAt)));
    return ok({ id: fila.id, overlaps: cerca.map((c) => c.title) });
  } catch (error) {
    if (chocan(error)) return fail('superposicion', 'Ya tenés otro trabajo confirmado en ese horario. Revisá la hora o dejalo como tentativo.');
    throw error;
  }
}

export async function setBookingStatus(actor: Actor, id: string, status: (typeof BOOKING_STATUSES)[number]): Promise<Result> {
  try {
    const [fila] = await getDb().update(bookings).set({ status }).where(eq(bookings.id, id)).returning({ id: bookings.id });
    if (!fila) return fail('no_encontrado', 'Ese trabajo ya no está en la agenda.');
    await audit({ actor, action: 'agenda.estado', entity: 'booking', entityId: id, detail: { a: status } });
    return ok(undefined);
  } catch (error) {
    if (chocan(error)) return fail('superposicion', 'Ya tenés otro trabajo confirmado en ese horario.');
    throw error;
  }
}

export async function saveBlock(actor: Actor, input: unknown): Promise<Result<{ id: string }>> {
  const parsed = blockSchema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const { date, until, from, to, reason } = parsed.data;
  const hasta = until ?? date;
  if (hasta < date) return fail('validacion', 'Revisá las fechas.', { until: 'Tiene que ser igual o posterior a la primera.' });
  const r = from && to && hasta === date ? rango(date, from, to) : { startsAt: toInstant(date, 0), endsAt: toInstant(addDays(hasta, 1), 0) };
  const [fila] = await getDb().insert(timeBlocks).values({ ...r, reason }).returning({ id: timeBlocks.id });
  await audit({ actor, action: 'agenda.bloquear', entity: 'time_block', entityId: fila!.id });
  return ok({ id: fila!.id });
}
export async function removeBlock(actor: Actor, id: string): Promise<Result> {
  await getDb().delete(timeBlocks).where(eq(timeBlocks.id, id));
  await audit({ actor, action: 'agenda.desbloquear', entity: 'time_block', entityId: id });
  return ok(undefined);
}

export interface AgendaMonth { bookings: Array<Booking & { inquiryName: string | null }>; blocks: Block[] }
/** Todo lo que toca un rango de días, con los datos privados: solo para el panel. */
export async function readAgenda(from: string, to: string): Promise<AgendaMonth> {
  const [desde, hasta] = [toInstant(from, 0), toInstant(addDays(to, 1), 0)];
  const db = getDb();
  const filas = await db.select({ booking: bookings, inquiryName: inquiries.contactName }).from(bookings).leftJoin(inquiries, eq(inquiries.id, bookings.inquiryId))
    .where(and(lt(bookings.startsAt, hasta), gt(bookings.endsAt, desde))).orderBy(asc(bookings.startsAt));
  const blocks = await db.select().from(timeBlocks).where(and(lt(timeBlocks.startsAt, hasta), gt(timeBlocks.endsAt, desde))).orderBy(asc(timeBlocks.startsAt));
  return { bookings: filas.map((f) => ({ ...f.booking, inquiryName: f.inquiryName })), blocks };
}
export async function getBooking(id: string): Promise<Booking | null> {
  if (!z.uuid().safeParse(id).success) return null;
  return (await getDb().select().from(bookings).where(eq(bookings.id, id)))[0] ?? null;
}

/** Lo que ve el público: día y parte del día. Nulo si el calendario está apagado. De la base salen solo horarios. */
export async function publicAvailability(month: string, now = new Date()): Promise<PublicAvailability | null> {
  const { modulos, calendario } = (await getSite()).settings;
  if (!modulos.agenda || !modulos.calendarioPublico) return null;
  const db = getDb();
  const [desde, hasta] = [toInstant(`${month}-01`, -1440), toInstant(`${addMonths(month, 1)}-01`, 1440)];
  const filas = await db.select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt, beforeMinutes: bookings.beforeMinutes, afterMinutes: bookings.afterMinutes, status: bookings.status })
    .from(bookings).where(and(ne(bookings.status, 'cancelada'), lt(bookings.startsAt, hasta), gt(bookings.endsAt, desde)));
  const bloqueos = await db.select({ startsAt: timeBlocks.startsAt, endsAt: timeBlocks.endsAt }).from(timeBlocks).where(and(lt(timeBlocks.startsAt, hasta), gt(timeBlocks.endsAt, desde)));
  return computeMonth(month, now, { published: true, ...calendario }, filas, bloqueos);
}

/** Archivo .ics para sumar un trabajo al calendario del iPhone. */
export function bookingIcs(b: Booking): string {
  const utc = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const texto = (v: string) => v.replace(/([\\;,])/g, '\\$1').replace(/\r\n|\r|\n/g, '\\n');
  const renglones = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jenny Rojas//Agenda//ES', 'BEGIN:VEVENT', `UID:${b.id}@jennyrojas`, `DTSTAMP:${utc(b.updatedAt)}`, `DTSTART:${utc(b.startsAt)}`, `DTEND:${utc(b.endsAt)}`,
    `SUMMARY:${texto(b.status === 'tentativa' ? `${b.title} (a confirmar)` : b.title)}`, ...(b.location ? [`LOCATION:${texto(b.location)}`] : []), 'END:VEVENT', 'END:VCALENDAR'];
  // Cada renglón del formato admite 75 bytes: lo que sobra sigue en el siguiente, con un espacio adelante.
  return renglones.flatMap((r) => { const out: string[] = []; let actual = ''; for (const c of r) { if (Buffer.byteLength(actual + c) > 73) { out.push(actual); actual = ' '; } actual += c; } return [...out, actual]; }).join('\r\n') + '\r\n';
}
/** Fecha y horas locales de un trabajo, para llenar el formulario. */
export const bookingTimes = (b: Pick<Booking, 'startsAt' | 'endsAt'>) => { const [a, z] = [toLocal(b.startsAt), toLocal(b.endsAt)]; return { date: a.date, from: a.minute, to: z.minute, endDate: z.date }; };
