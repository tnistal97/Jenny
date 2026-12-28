// Copias que Jenny puede bajar desde el panel. La del contenido no lleva consultas, pero sí las constancias de permiso de
// las fotos, que nombran a alguien. La de consultas es otra, pide la contraseña y sale en una planilla.
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { asc, desc } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { documents, inquiries, photos, redirects } from '@/db/schema';
import { INQUIRY_KIND_LABEL, INQUIRY_STATUS_LABEL, PRODUCTION_TYPE_LABEL, SOURCE_LABEL } from '@/domain/estados';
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
