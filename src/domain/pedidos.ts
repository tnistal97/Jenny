// Lo de las consultas que también usa el navegador. Va aparte de las reglas de validación (consultas.ts) para que esas,
// que pesan 35 KB, no le lleguen a quien abre un formulario.
import { CRAFTS } from './estados';

/** Servicios de una producción. «Retoques» no es un oficio: es quedarse durante la jornada. */
export const PRODUCTION_SERVICES = [...CRAFTS, 'retoques'] as const;
export type ProductionService = (typeof PRODUCTION_SERVICES)[number];
export const PRODUCTION_SERVICE_LABEL: Record<ProductionService, string> = { makeup: 'Maquillaje', hair: 'Peinado', brows: 'Cejas', retoques: 'Retoques durante la jornada' };
export const DURATIONS = ['media', 'jornada', 'varios', 'no-se'] as const;
export const DURATION_LABEL: Record<(typeof DURATIONS)[number], string> = { media: 'Media jornada (4 h)', jornada: 'Jornada (8 h)', varios: 'Más de un día', 'no-se': 'Todavía no sé' };

export type InquiryResponse =
  | { ok: true; ref: string; /** Falso si es un envío repetido o parece automático: no se cuenta como consulta. */ measure: boolean; /** Mensaje para avisarle también por WhatsApp. */ message: string; whatsappUrl: string | null }
  | { ok: false; error: { code: 'validacion' | 'demasiados_intentos' | 'servidor'; message: string; fields?: Record<string, string> } };

/** Reconoce qué dejó la persona en un solo campo de contacto. */
export function readContact(value: string): { phone: string | null; email: string | null; instagram: string | null } {
  const v = value.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return { phone: null, email: v.toLowerCase(), instagram: null };
  if (/^[\d\s()+.-]+$/.test(v) && v.replace(/\D/g, '').length >= 8) return { phone: v, email: null, instagram: null };
  return { phone: null, email: null, instagram: v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '').slice(0, 60) };
}

/** Teléfono argentino en el formato de WhatsApp (549 + diez cifras), o nulo si no se puede asegurar. */
export function normalizePhone(value: string | null | undefined): string | null {
  let n = (value ?? '').replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '');
  if (n.startsWith('549')) n = n.slice(3); else if (n.startsWith('54')) n = n.slice(2);
  n = n.replace(/^0/, '');
  // El 15 va después del código de área: 11 15 2233-4455.
  if (n.length === 12) n = n.replace(/^(\d{2,4})15(\d{6,8})$/, (todo, area: string, resto: string) => (area.length + resto.length === 10 ? area + resto : todo));
  return n.length === 10 ? `549${n}` : null;
}

/** Un WhatsApp como se lee y se copia: «+54 9 11 2233-4455». Las cifras son las mismas; cambia dónde se separan. */
export function phoneText(n: string): string {
  const propio = /^549(\d{10})$/.exec(n)?.[1];
  if (!propio) return `+${n}`;
  const area = propio.startsWith('11') ? 2 : 3, resto = propio.slice(area);
  return `+54 9 ${propio.slice(0, area)} ${resto.slice(0, -4)}-${resto.slice(-4)}`;
}
