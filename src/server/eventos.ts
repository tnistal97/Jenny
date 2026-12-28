// Medición propia: solo señales de contacto, sin IP, sin navegador y sin datos personales. Un toque en
// WhatsApp no es una consulta: es alguien que abrió el chat.
import 'server-only';
import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { inquiries, siteEvents } from '@/db/schema';
import { attributionSchema } from '@/domain/consultas';
import { SITE_EVENT_TYPES, type SiteEventType, type Source } from '@/domain/estados';
import { CODE } from '@/domain/mensajes';
import { classifySource } from '@/lib/atribucion';
import { cleanAttribution } from './consultas';
import { hit } from './limites';

export const siteEventSchema = z.object({
  type: z.enum(SITE_EVENT_TYPES), path: z.string().max(300).nullish(), code: z.string().max(60).nullish(), attribution: attributionSchema.default({}),
});

/** Devuelve false si se descartó por el límite. La huella de la IP se usa solo para eso y no se guarda. */
export async function recordEvent(input: z.output<typeof siteEventSchema>, ipHash: string): Promise<boolean> {
  if (!(await hit(`evento:${ipHash}`, 30, 600)).allowed) return false;
  const attribution = cleanAttribution(input.attribution);
  await getDb().insert(siteEvents).values({
    type: input.type, path: input.path?.startsWith('/') ? input.path.split(/[?#]/)[0]!.slice(0, 160) : null,
    // Lo que no tiene forma de código no se guarda: por acá no puede entrar un nombre ni un teléfono.
    code: input.code && CODE.test(input.code) ? input.code : null,
    source: classifySource(attribution), campaign: attribution.utmCampaign?.slice(0, 120) ?? null,
  });
  return true;
}

export interface ContactSummary {
  days: number;
  events: Partial<Record<SiteEventType, number>>;
  /** Consultas guardadas (pedidos y cargadas a mano), sin las sospechosas. */
  inquiries: number;
  bySource: Array<{ source: Source; count: number }>;
  byPath: Array<{ path: string; count: number }>;
}
export async function contactSummary(days = 30, now = new Date()): Promise<ContactSummary> {
  const db = getDb();
  const desde = new Date(now.getTime() - days * 86_400_000);
  const cuenta = sql<number>`count(*)`.mapWith(Number);
  const [tipos, origenes, paginas, [guardadas]] = [
    await db.select({ type: siteEvents.type, count: cuenta }).from(siteEvents).where(gte(siteEvents.createdAt, desde)).groupBy(siteEvents.type),
    await db.select({ source: siteEvents.source, count: cuenta }).from(siteEvents).where(and(gte(siteEvents.createdAt, desde), eq(siteEvents.type, 'whatsapp_click'))).groupBy(siteEvents.source).orderBy(sql`2 desc`),
    await db.select({ path: siteEvents.path, count: cuenta }).from(siteEvents).where(and(gte(siteEvents.createdAt, desde), eq(siteEvents.type, 'whatsapp_click'), sql`${siteEvents.path} is not null`)).groupBy(siteEvents.path).orderBy(sql`2 desc`).limit(6),
    await db.select({ count: cuenta }).from(inquiries).where(and(gte(inquiries.createdAt, desde), eq(inquiries.suspicious, false))),
  ];
  return { days, events: Object.fromEntries(tipos.map((t) => [t.type, t.count])), inquiries: guardadas?.count ?? 0, bySource: origenes, byPath: paginas.map((p) => ({ path: p.path!, count: p.count })) };
}

export const deleteOldEvents = async (now = new Date()) => (await getDb().delete(siteEvents).where(lt(siteEvents.createdAt, new Date(now.getTime() - 790 * 86_400_000))).returning({ id: siteEvents.id })).length;
