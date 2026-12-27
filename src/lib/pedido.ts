// Lo que controla el navegador antes de enviar un pedido. Son los mismos mensajes que da el servidor
// (src/domain/consultas.ts), que es el que decide: una prueba compara los dos.
import type { ProductionType } from '@/domain/estados';
import { today } from './fechas';

export interface PedidoValores {
  type: ProductionType | ''; services: string[]; people: string; date: string; dateTbd: boolean; duration: string; location: string;
  name: string; company: string; email: string; phone: string; detail: string;
  /** Con la fecha sin definir: «en marzo». */
  when?: string;
}
export type CampoPedido = 'type' | 'services' | 'people' | 'date' | 'name' | 'email' | 'phone';

export function revisarPedido(v: PedidoValores): Array<[CampoPedido, string]> {
  const faltan: Array<[CampoPedido, string]> = [];
  if (!v.type) faltan.push(['type', 'Elegí el tipo de producción. Si no está en la lista, marcá Otro.']);
  if (!v.services.length) faltan.push(['services', 'Marcá al menos un servicio.']);
  if (v.people && !/^([1-9]\d?|[1-4]\d\d|500)$/.test(v.people)) faltan.push(['people', 'Escribí un número entre 1 y 500.']);
  if (!v.dateTbd && !v.date) faltan.push(['date', 'Elegí la fecha o marcá Todavía no está definida.']);
  else if (!v.dateTbd && v.date < today()) faltan.push(['date', 'Esa fecha ya pasó. Revisá el día y el año.']);
  if (!v.name.trim()) faltan.push(['name', 'Escribí tu nombre.']);
  if (!v.email.trim() && !v.phone.trim()) faltan.push(['email', 'Dejá un email o un WhatsApp para que Jenny te pueda responder.']);
  if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) faltan.push(['email', 'Al email le falta una parte: tiene que quedar como nombre@ejemplo.com.']);
  if (v.phone.trim() && (!/^[\d\s()+.-]+$/.test(v.phone.trim()) || v.phone.replace(/\D/g, '').length < 8)) faltan.push(['phone', 'Revisá el número, con código de área: 11 2233-4455.']);
  return faltan;
}

/**
 * A dónde va un pedido:
 * - base: lo guarda el servidor y Jenny lo ve en el panel.
 * - netlify: lo reciben los formularios de Netlify, que avisan por mail.
 * - mensaje: el sitio no guarda nada. Arma el mensaje y lo manda la persona: nunca dice «recibimos».
 */
export type Entrega = 'base' | 'netlify' | 'mensaje';

export async function enviarANetlify(formulario: 'pedido' | 'consulta', datos: Record<string, string>): Promise<boolean> {
  try {
    const r = await fetch('/__forms.html', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ 'form-name': formulario, ...datos }).toString() });
    return r.ok;
  } catch { return false; }
}
