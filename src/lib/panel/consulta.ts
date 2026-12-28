// Lo que el panel arma con los datos de una consulta: por dónde contestar, el saludo y lo que se puede leer de
// un mensaje pegado.
import { normalizePhone } from '@/domain/consultas';
import { diaEnPalabras, whatsappUrl } from '@/domain/mensajes';
import { addMonths, isValidDate, today } from '@/lib/fechas';

/** El número como lo pide WhatsApp. Uno de otro país va con las cifras que haya. */
export function paraWhatsapp(telefono: string | null | undefined): string | null {
  const propio = normalizePhone(telefono);
  if (propio) return propio;
  const cifras = (telefono ?? '').replace(/\D/g, '').replace(/^00/, '');
  return cifras.length >= 8 ? cifras : null;
}
/** «+54 9 11 2233-4455», para leerlo. */
export function telefonoLindo(telefono: string): string {
  const m = /^549(11|\d{3})(\d{3,4})(\d{4})$/.exec(telefono);
  return m ? `${m[1]} ${m[2]}-${m[3]}` : telefono;
}
export const saludo = (c: { name: string | null; eventDate: string | null }) =>
  `¡Hola${c.name?.trim() ? `, ${c.name.trim().split(/\s+/)[0]}` : ''}! Soy Jenny. Vi tu consulta${diaEnPalabras(c.eventDate) ? ` para el ${diaEnPalabras(c.eventDate)}` : ''}.`;
export const enlaceDeWhatsapp = (telefono: string | null | undefined, mensaje: string) => whatsappUrl(paraWhatsapp(telefono) ?? '', mensaje);

/** Un importe como se escribe acá: «80.000», «80.000,50», «$ 80000». Nulo si no se entiende. */
export function leerImporte(texto: string): number | null {
  const t = texto.replace(/[\s$]|ars|usd|u\$s/gi, '');
  if (!/^\d[\d.,]*$/.test(t)) return null;
  // Con coma, la coma separa los centavos. Sin coma, un punto seguido de tres cifras separa los miles.
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /\.\d{3}(\.|$)/.test(t) ? t.replace(/\./g, '') : t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** «20 de marzo» o «20/3»: la próxima vez que caiga. */
function leerFecha(texto: string, hoy: string): string | null {
  const enPalabras = new RegExp(`\\b(\\d{1,2}) de (${MESES.join('|')}|setiembre)\\b`, 'i').exec(texto);
  const conBarras = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(texto.replace(/^\s*\[[^\]]*\]/gm, ''));
  const dia = Number(enPalabras?.[1] ?? conBarras?.[1]);
  const mes = enPalabras ? MESES.indexOf(enPalabras[2]!.toLowerCase().replace('setiembre', 'septiembre')) + 1 : Number(conBarras?.[2]);
  if (!dia || !mes) return null;
  const armar = (anio: string) => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  const este = armar(hoy.slice(0, 4));
  const fecha = este >= hoy ? este : armar(addMonths(hoy.slice(0, 7), 12).slice(0, 4));
  return isValidDate(fecha) ? fecha : null;
}
/**
 * Lee lo que se pueda de un mensaje pegado. WhatsApp copia «[20/3 15:32] Lucía: Hola»; el sitio escribe «Hola
 * Jenny, soy Lucía». Es una propuesta: ella la ve y la corrige.
 */
export function leerMensaje(texto: string, hoy = today()): { nombre: string | null; telefono: string | null; fecha: string | null } {
  const quien = /^\s*\[[^\]]+\]\s*([^:\n]{2,40}):/m.exec(texto)?.[1]?.trim();
  const esNumero = !!quien && /^[+\d\s()-]+$/.test(quien);
  const soy = /\bsoy ([A-ZÁÉÍÓÚÑ][\p{L}'-]*(?: [A-ZÁÉÍÓÚÑ][\p{L}'-]*){0,2})/u.exec(texto)?.[1];
  const numero = /(?:\+?54[\s-]?)?(?:9[\s-]?)?\(?\d{2,4}\)?[\s-]?(?:15[\s-]?)?\d{3,4}[\s-]?\d{4}\b/.exec(texto.replace(/^\s*\[[^\]]*\]/gm, ''))?.[0];
  return { nombre: soy ?? (quien && !esNumero ? quien : null), telefono: esNumero ? quien : numero && normalizePhone(numero) ? numero.trim() : null, fecha: leerFecha(texto, hoy) };
}
