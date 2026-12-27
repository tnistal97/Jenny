// Los mensajes de WhatsApp que se arman con lo que la persona completó. Corren en el navegador y en el
// servidor. Funcionan si se envían tal cual: sin corchetes ni huecos. Lo que falta no aparece.
import { formatDay, isValidDate } from '@/lib/fechas';
import type { ProductionType } from './estados';

export const enumerar = (items: readonly string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`);
const oracion = (t: string) => { const v = t.trim().replace(/\s+/g, ' '); return v && !/[.!?…]$/.test(v) ? `${v}.` : v; };
/** «sábado 20 de marzo» */
export const diaEnPalabras = (date: string | null | undefined) => (date && isValidDate(date) ? formatDay(date).replace(',', '') : '');

/** Sin letras ni números que se confundan al leerlos en voz alta. */
export const CODE_ALPHABET = 'ACDEFGHJKLMNPQRTUVWXY34679';
export const CODE_LENGTH = 6;
export const CODE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);
/** Código corto que viaja en el mensaje: une lo que llega por WhatsApp con la visita que lo originó. */
export function newCode(random: (max: number) => number = (max) => Math.floor(Math.random() * max)): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[random(CODE_ALPHABET.length)]).join('');
}
/** Busca el código en un mensaje pegado: «(web: cejas · K7QF2M)». */
export const findCode = (texto: string) => texto.toUpperCase().match(new RegExp(`\\b[${CODE_ALPHABET}]{${CODE_LENGTH}}\\b(?=\\s*\\))`))?.[0] ?? (CODE.test(texto.trim().toUpperCase()) ? texto.trim().toUpperCase() : null);

/** Suma el código a un mensaje que termina en «(web: página)». */
export const withCode = (message: string, code: string) => message.replace(/\(web: ([^()·]+)\)\s*$/, (_, pagina: string) => `(web: ${pagina.trim()} · ${code})`);

export interface ClientMessage { services: string[]; date?: string | null; zone?: string | null; detail?: string | null; name?: string | null; reference?: string | null }
/** `code` va solo cuando hay una base donde buscarlo después. */
export function clientMessage(c: ClientMessage, page: string, code?: string | null): string {
  const cuando = diaEnPalabras(c.date);
  // Si no marcó nada, no se decide por ella: queda como una consulta abierta.
  const tema = c.services.length ? `Te consulto por ${enumerar(c.services.map((s) => s.toLowerCase()))}` : 'Te quiero hacer una consulta';
  return [
    c.name?.trim() ? `Hola Jenny, soy ${c.name.trim()}.` : 'Hola Jenny, vengo de tu web.',
    `${tema}${cuando ? ` para el ${cuando}` : ''}${c.zone?.trim() ? `, en ${c.zone.trim()}` : ''}${c.reference ? `, en la línea de «${c.reference}»` : ''}.`,
    oracion(c.detail ?? ''),
    cuando ? '¿Podés ese día?' : '¿Cómo trabajás y cuánto sale?',
    code ? `(web: ${page} · ${code})` : `(web: ${page})`,
  ].filter(Boolean).join(' ');
}

/** Cómo se nombra cada producción dentro de una oración. */
const PRODUCCION: Record<ProductionType, string> = {
  fotografia: 'una sesión de fotos', editorial: 'una editorial', campana: 'una campaña', lookbook: 'un lookbook', video: 'un video',
  contenido: 'contenido para redes', desfile: 'un desfile', evento: 'un evento', otro: 'una producción',
};
export interface ProductionMessage { type: ProductionType; services: string[]; people?: number | null; date?: string | null; location?: string | null; name: string; company?: string | null }
export function productionMessage(p: ProductionMessage, code: string): string {
  const datos = [
    diaEnPalabras(p.date) || 'con fecha a definir', p.location?.trim() && `en ${p.location.trim()}`,
    p.people && `${p.people} ${p.people === 1 ? 'persona' : 'personas'}`, enumerar(p.services.map((s) => s.toLowerCase())),
  ].filter(Boolean).join(', ');
  return `Hola Jenny, soy ${p.name.trim()}${p.company?.trim() ? `, de ${p.company.trim()}` : ''}. Te mandé desde la web un pedido para ${PRODUCCION[p.type]}: ${datos}. ¿Lo pudiste ver? (web: pedido ${code})`;
}

/** El pedido entero en un mensaje: para cuando el sitio no lo guarda y lo manda la propia persona. */
export function fullRequestMessage(p: ProductionMessage & { /** Si la fecha no está definida: «en marzo». */ when?: string | null; duration?: string | null; detail?: string | null; reference?: string | null; email?: string | null; phone?: string | null }): string {
  const [mail, telefono] = [p.email?.trim(), p.phone?.trim()];
  const datos = [
    diaEnPalabras(p.date) || (p.when?.trim() ? `más o menos ${p.when.trim()}` : 'con fecha a definir'), p.location?.trim() && `en ${p.location.trim()}`, p.people && `${p.people} ${p.people === 1 ? 'persona' : 'personas'}`,
    enumerar(p.services.map((s) => s.toLowerCase())), p.duration?.trim().toLowerCase(),
  ].filter(Boolean).join(', ');
  return [
    `Hola Jenny, soy ${p.name.trim()}${p.company?.trim() ? `, de ${p.company.trim()}` : ''}.`, `Estoy armando ${PRODUCCION[p.type]}: ${datos}.`,
    p.reference ? `Me gustó «${p.reference}».` : '', oracion(p.detail ?? ''),
    mail && telefono ? `Mi mail es ${mail} y mi teléfono, ${telefono}.` : mail ? `Mi mail es ${mail}.` : telefono ? `Mi teléfono es ${telefono}.` : '',
    '¿Podés?', '(web: producciones)',
  ].filter(Boolean).join(' ');
}

// ───────────────────────── lo que escribe Jenny ─────────────────────────

/** Presupuesto listo para mandar. Lo abre en WhatsApp y lo puede cambiar antes de enviarlo. */
export function quoteMessage(q: { name?: string | null; amount: number; currency: 'ARS' | 'USD'; detail?: string | null; date?: string | null; validUntil?: string | null }): string {
  const importe = new Intl.NumberFormat('es-AR', { style: 'currency', currency: q.currency, maximumFractionDigits: Number.isInteger(q.amount) ? 0 : 2 }).format(q.amount).replace(/\u00a0/g, ' ');
  return [
    `¡Hola${q.name?.trim() ? `, ${q.name.trim()}` : ''}!`,
    `Te paso el valor${diaEnPalabras(q.date) ? ` para el ${diaEnPalabras(q.date)}` : ''}: ${importe}.`,
    q.detail?.trim() && `Incluye: ${oracion(q.detail)}`,
    diaEnPalabras(q.validUntil) && `Vale hasta el ${diaEnPalabras(q.validUntil)}.`,
    'Si te sirve, avisame y te guardo la fecha.',
  ].filter(Boolean).join(' ');
}
export function confirmationMessage(c: { name?: string | null; date: string; time?: string | null; location?: string | null }): string {
  return [
    `¡Hola${c.name?.trim() ? `, ${c.name.trim()}` : ''}! Quedó confirmado para el ${diaEnPalabras(c.date)}`,
    c.time && ` a las ${c.time}`, c.location?.trim() && `, en ${c.location.trim()}`, '. Cualquier cambio, avisame por acá.',
  ].filter(Boolean).join('');
}

/** Pedir permiso para mostrar una foto. Se manda a quien aparece o a quien la sacó. */
export function permissionMessage(p: { to: 'persona' | 'autor'; name?: string | null; ads?: boolean }): string {
  return [
    `¡Hola${p.name?.trim() ? `, ${p.name.trim()}` : ''}! Estoy armando mi web y me gustaría mostrar ${p.to === 'autor' ? 'esta foto que sacaste' : 'esta foto donde aparecés'}, con mi trabajo.`,
    '¿Me das permiso para publicarla ahí y en mis redes?',
    p.ads ? '¿Y para usarla en publicidad?' : '',
    p.to === 'autor' ? 'Contame también cómo querés que figure tu crédito.' : 'Decime también si querés que ponga tu nombre o preferís que no.',
    'Si más adelante cambiás de idea, me avisás y la saco.',
  ].filter(Boolean).join(' ');
}

/** Enlace oficial de WhatsApp. `phone`: 549 más diez cifras. */
export const whatsappUrl = (phone: string, message: string) => `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
