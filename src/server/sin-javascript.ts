// Los formularios también se pueden enviar sin JavaScript (o antes de que termine de cargar). Llegan como un
// envío común: se guardan si hay base; si no, se contesta con el mensaje ya escrito.
import 'server-only';
import { type InquiryInput, PRODUCTION_SERVICE_LABEL } from '@/domain/consultas';
import type { Craft } from '@/domain/estados';
import { clientMessage, fullRequestMessage, whatsappUrl } from '@/domain/mensajes';

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Página mínima, sin nada de afuera. `volver` es siempre una dirección del sitio. */
export const simplePage = (status: number, titulo: string, parrafos: string[], acciones: Array<[string, string]>, volver: string) => new Response(
  `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapar(titulo)} | Jenny Rojas</title><style>@font-face{font-family:Titulos;src:url(/tipografias/playfair-1.woff2) format('woff2');font-display:swap}@font-face{font-family:Texto;src:url(/tipografias/jost-1.woff2) format('woff2');font-weight:300 600;font-display:swap}html{background:#f7f2ec;color:#16120e}body{margin:0 auto;max-width:40rem;padding:3.5rem 1.5rem;font:400 1.0625rem/1.6 Texto,system-ui,sans-serif}h1{margin:0 0 1.5rem;font:400 clamp(2.25rem,8vw,3rem)/1.08 Titulos,Georgia,serif}a{display:inline-flex;align-items:center;min-height:2.75rem;color:inherit;text-underline-offset:.28em}blockquote{margin:1.5rem 0;padding:1.25rem 1.5rem;border-left:2px solid #b27d73;background:#fbf9f5;font:400 1.125rem/1.6 Titulos,Georgia,serif}</style></head><body><h1>${escapar(titulo)}</h1>${parrafos.map((p) => (p.startsWith('>') ? `<blockquote>${escapar(p.slice(1))}</blockquote>` : `<p>${escapar(p)}</p>`)).join('')}${[...acciones, ['Volver al sitio', volver] as [string, string]].map(([t, h]) => `<p><a href="${escapar(h)}">${escapar(t)}</a></p>`).join('')}</body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } },
);

/** Un envío común convertido a lo que valida el esquema. */
export function fromFormData(d: FormData): Record<string, unknown> {
  const uno = (n: string) => String(d.get(n) ?? '');
  return { ...Object.fromEntries([...d.keys()].map((k) => [k, uno(k)])), services: d.getAll('services').map(String), dateTbd: d.get('dateTbd') !== null, date: uno('date') || null, startedAt: null };
}

const OFICIO: Record<Craft, string> = { makeup: 'Maquillaje', hair: 'Peinado', brows: 'Cejas' };
/** El mensaje entero, para mandarlo a mano. */
export const writtenMessage = (i: InquiryInput) => i.kind === 'produccion'
  ? fullRequestMessage({ ...i, services: i.services.map((s) => PRODUCTION_SERVICE_LABEL[s]), duration: null })
  : clientMessage({ ...i, services: i.services.map((s) => OFICIO[s]) }, i.page || 'contacto');
export const handOver = (mensaje: string, whatsapp: string | null, instagram: string | null, volver: string) => simplePage(200, 'Tu mensaje está escrito. Falta mandarlo.', [`>${mensaje}`], [
  ...(whatsapp ? [['Abrir WhatsApp con este mensaje', whatsappUrl(whatsapp, mensaje)] as [string, string]] : []), ...(instagram ? [['Escribirme por Instagram', `https://ig.me/m/${instagram}`] as [string, string]] : []),
], volver);
