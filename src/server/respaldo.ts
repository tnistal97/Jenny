// Copias que Jenny puede bajar desde el panel. La del contenido no lleva consultas, pero sí las constancias de permiso de
// las fotos, que nombran a alguien. La de consultas es otra, pide la contraseña y sale en una planilla.
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { documents, inquiries, photos, redirects } from '@/db/schema';
import { INQUIRY_KIND_LABEL, INQUIRY_STATUS_LABEL, type InquiryStatus, PRODUCTION_TYPE_LABEL, SOURCE_LABEL } from '@/domain/estados';
import { env } from './env';

export async function exportContent() {
  const db = getDb();
  const [docs, fotos, direcciones] = [await db.select().from(documents).orderBy(asc(documents.kind), asc(documents.position)), await db.select().from(photos).orderBy(asc(photos.createdAt)), await db.select().from(redirects)];
  return { formato: 'jenny-rojas/contenido', version: 1, fecha: new Date().toISOString(), documentos: docs, fotos, direcciones };
}

/** Una celda que empieza con estos signos, una planilla la ejecuta como fórmula. */
const celda = (v: unknown) => { const t = v === null || v === undefined ? '' : String(v); return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
export async function exportInquiries(): Promise<string> {
  const filas = await getDb().select().from(inquiries).orderBy(desc(inquiries.createdAt));
  const columnas = ['Código', 'Llegó', 'Tipo', 'Estado', 'Nombre', 'Teléfono', 'Email', 'Instagram', 'Fecha del trabajo', 'Lugar', 'Personas', 'Producción', 'Marca', 'Mensaje', 'Notas', 'Presupuesto', 'Moneda', 'Origen', 'Campaña'];
  const cuerpo = filas.map((c) => [
    c.ref, c.createdAt.toISOString().slice(0, 16).replace('T', ' '), INQUIRY_KIND_LABEL[c.kind], INQUIRY_STATUS_LABEL[c.status], c.contactName, c.contactPhone, c.contactEmail, c.contactInstagram, c.eventDate, c.location, c.people,
    c.brief.type ? PRODUCTION_TYPE_LABEL[c.brief.type as keyof typeof PRODUCTION_TYPE_LABEL] ?? c.brief.type : '', c.brief.company, c.message, c.notes, c.quoteAmount, c.quoteAmount ? c.quoteCurrency : '', SOURCE_LABEL[c.source], c.attribution.utmCampaign,
  ].map(celda).join(';'));
  // La marca del principio hace que Excel lea bien los acentos.
  return `\uFEFF${[columnas.map(celda).join(';'), ...cuerpo].join('\r\n')}\r\n`;
}

/**
 * Las consultas que llegaron por un anuncio de Google y avanzaron, en el formato que pide Google Ads para importar conversiones. No
 * lleva nombres ni contactos: el código del clic, la fecha, el importe y el código de la consulta, que evita contarla dos veces.
 *   calificada  Jenny le pasó un presupuesto (o confirmó directamente)
 *   reserva     quedó confirmada
 * Los nombres tienen que ser idénticos a los de Google Ads, y son solo de Jenny: ver docs/tecnica/medicion.md
 */
export const ADS_CONVERSIONS = { calificada: 'Jenny - Consulta calificada', reserva: 'Jenny - Reserva confirmada' } as const;
/** Google no acepta conversiones de un clic de hace más de 90 días. */
const DIAS_DE_GOOGLE = 90;
export async function exportConversions(now = new Date()): Promise<string> {
  const db = getDb();
  // «inquiries.id» va escrito: la librería pone el nombre de la columna sin su tabla, y acá adentro sería el de la historia.
  const cuando = (estados: InquiryStatus[]) => sql<Date | null>`(select min(e.created_at) from inquiry_events e where e.inquiry_id = inquiries.id and e.to_status::text in (${sql.join(estados.map((x) => sql`${x}`), sql`, `)}))`.mapWith((v) => (v ? new Date(v as string) : null));
  const filas = await db.select({
    ref: inquiries.ref, status: inquiries.status, gclid: sql<string>`${inquiries.attribution}->>'gclid'`, amount: inquiries.quoteAmount, currency: inquiries.quoteCurrency,
    calificada: cuando(['presupuestada', 'confirmada', 'realizada']), reserva: cuando(['confirmada', 'realizada']),
  }).from(inquiries).where(and(eq(inquiries.suspicious, false), sql`${inquiries.attribution}->>'gclid' is not null`)).orderBy(desc(inquiries.createdAt));
  const desde = now.getTime() - DIAS_DE_GOOGLE * 86_400_000;
  const hora = (d: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'short', timeStyle: 'medium' }).format(d);
  const lineas = filas.flatMap((f) => (['calificada', 'reserva'] as const).flatMap((tipo) => {
    const fecha = f[tipo];
    // Una reserva que se cayó deja de contar como reserva; el presupuesto que se pasó, no.
    if (!fecha || fecha.getTime() < desde || (tipo === 'reserva' && f.status !== 'confirmada' && f.status !== 'realizada')) return [];
    const conImporte = tipo === 'reserva' && f.amount !== null;
    return [[f.gclid, ADS_CONVERSIONS[tipo], hora(fecha), conImporte ? f.amount : '', conImporte ? f.currency : '', f.ref].join(',')];
  }));
  return ['Parameters:TimeZone=America/Argentina/Buenos_Aires', 'Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency,Order ID', ...lineas, ''].join('\r\n');
}

// Una descarga es un enlace común. Lo que pide contraseña se confirma antes y deja un permiso de cinco minutos.
const MINUTOS = 5;
const firma = (texto: string) => createHmac('sha256', env().APP_SECRET).update(`descarga|${texto}`).digest('base64url');
export const downloadPass = (userId: string, what: string, now = Date.now()) => { const vence = now + MINUTOS * 60_000; return `${vence}.${firma(`${userId}|${what}|${vence}`)}`; };
export function checkDownloadPass(pass: string | null, userId: string, what: string, now = Date.now()): boolean {
  const [vence, recibida] = (pass ?? '').split('.');
  if (!vence || !recibida || !/^\d{13}$/.test(vence) || Number(vence) < now) return false;
  const [a, b] = [Buffer.from(firma(`${userId}|${what}|${vence}`)), Buffer.from(recibida)];
  return a.length === b.length && timingSafeEqual(a, b);
}
