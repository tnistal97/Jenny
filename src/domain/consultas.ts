// Lo que viaja desde los formularios del sitio hasta POST /api/consultas/. El navegador y el servidor
// validan con el mismo esquema y muestran los mismos mensajes.
import { z } from 'zod';
import { isValidDate, today } from '@/lib/fechas';
import { CRAFTS, PRODUCTION_TYPES } from './estados';
import { CODE } from './mensajes';
import { DURATIONS, PRODUCTION_SERVICES } from './pedidos';

export * from './pedidos';

const corto = (max: number, mensaje: string) => z.string().trim().max(max, mensaje).transform((v) => v || null).nullish().transform((v) => v ?? null);
const fecha = z.string().trim().transform((v) => v || null).nullish().transform((v) => v ?? null)
  .refine((v) => v === null || isValidDate(v), 'Revisá la fecha.')
  .refine((v) => v === null || !isValidDate(v) || v >= today(), 'Esa fecha ya pasó. Revisá el día y el año.')
  .refine((v) => v === null || !isValidDate(v) || v < `${Number(today().slice(0, 4)) + 3}`, 'Falta mucho para esa fecha. Revisá el año.');
const email = z.string().trim().toLowerCase().max(160).transform((v) => v || null).nullish().transform((v) => v ?? null)
  .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Al email le falta una parte: tiene que quedar como nombre@ejemplo.com.');
const telefono = z.string().trim().max(40).transform((v) => v || null).nullish().transform((v) => v ?? null)
  .refine((v) => v === null || (/^[\d\s()+.-]+$/.test(v) && v.replace(/\D/g, '').length >= 8), 'Revisá el número, con código de área: 11 2233-4455.');

const texto = z.string().max(300).nullish().transform((v) => v || undefined);
export const attributionSchema = z.object({
  utmSource: texto, utmMedium: texto, utmCampaign: texto, utmTerm: texto, utmContent: texto,
  gclid: texto, gbraid: texto, wbraid: texto, fbclid: texto, ttclid: texto, landing: texto, referrer: texto, firstSeenAt: texto,
}).partial();

const comun = {
  /** Página desde la que escribió: «producciones». */
  page: z.string().max(120).default(''),
  /** Trabajo que estaba mirando. */
  reference: corto(120, 'Hasta 120 letras.'),
  attribution: attributionSchema.default({}),
  code: z.string().regex(CODE).optional(),
  /** Campo trampa: una persona no lo ve. */
  website: z.string().max(200).default(''),
  /** Cuándo se abrió el formulario, según el reloj del celular. */
  startedAt: z.number().int().positive().nullish(),
};

const PERSONAS = 'Escribí un número entre 1 y 500.';
export const productionInputSchema = z.object({
  kind: z.literal('produccion'),
  type: z.enum(PRODUCTION_TYPES, 'Elegí el tipo de producción. Si no está en la lista, marcá Otro.'),
  services: z.array(z.enum(PRODUCTION_SERVICES)).max(4).min(1, 'Marcá al menos un servicio.'),
  people: z.union([z.literal(''), z.coerce.number(PERSONAS).int(PERSONAS).min(1, PERSONAS).max(500, PERSONAS)], PERSONAS).nullish().transform((v) => v || null),
  date: fecha,
  dateTbd: z.boolean().default(false),
  duration: z.enum(DURATIONS).default('no-se'),
  location: corto(120, 'Con el estudio o el barrio alcanza: hasta 120 letras.'),
  name: z.string().trim().min(1, 'Escribí tu nombre.').max(80, 'Hasta 80 letras.'),
  company: corto(100, 'Hasta 100 letras.'),
  email, phone: telefono,
  detail: corto(2000, 'Quedó muy largo: hasta 2.000 letras. Si el brief es más extenso, pegá un enlace.'),
  ...comun,
}).superRefine((v, ctx) => {
  if (!v.date && !v.dateTbd) ctx.addIssue({ code: 'custom', path: ['date'], message: 'Elegí la fecha o marcá Todavía no está definida.' });
  if (!v.email && !v.phone) ctx.addIssue({ code: 'custom', path: ['email'], message: 'Dejá un email o un WhatsApp para que Jenny te pueda responder.' });
}).transform((v) => ({ ...v, date: v.dateTbd ? null : v.date }));

/** Consulta de una clienta que se guarda. Solo existe mientras no hay un WhatsApp cargado: si lo hay, abre el chat y no se guarda nada personal. */
export const clientInputSchema = z.object({
  kind: z.literal('clienta'),
  services: z.array(z.enum(CRAFTS)).max(3).default([]),
  date: fecha,
  zone: corto(80, 'Con el barrio alcanza: hasta 80 letras.'),
  detail: corto(500, 'Quedó largo para un mensaje: hasta 500 letras.'),
  name: z.string().trim().min(1, 'Escribí tu nombre.').max(60, 'Hasta 60 letras.'),
  /** WhatsApp, email o usuario de Instagram. */
  contact: z.string().trim().min(3, 'Dejá un WhatsApp, un email o tu Instagram para que Jenny te pueda responder.').max(160),
  ...comun,
});

export const inquiryInputSchema = z.union([productionInputSchema, clientInputSchema]);
export type ProductionInput = z.output<typeof productionInputSchema>;
export type ClientInput = z.output<typeof clientInputSchema>;
export type InquiryInput = ProductionInput | ClientInput;
export const parseInquiry = (input: unknown) => ((input as { kind?: unknown } | null)?.kind === 'clienta' ? clientInputSchema.safeParse(input) : productionInputSchema.safeParse(input));
