// Señales de contacto, desde el navegador. Con la medición apagada no hace nada: ni cookie ni pedidos.
// Un toque en un botón de WhatsApp es una señal, no una consulta. A Google se le cuentan como conversión dos cosas: un pedido que
// guardó el servidor y una consulta completada que abrió el chat. Qué es cada una: docs/tecnica/medicion.md
import type { SiteEventType } from '@/domain/estados';
import { getAttribution } from './atribucion';

type Gtag = (tipo: 'event', nombre: string, datos: Record<string, unknown>) => void;
/** Medición propia: solo si hay una base donde guardarla. */
export const midiendo = () => document.documentElement.dataset.medicion === 'si';

/** `code` es el código de la consulta. Con él, Google cuenta una sola vez la misma, aunque la página se recargue. */
export function medir(type: SiteEventType | 'consulta_whatsapp', code?: string): void {
  try {
    const { gtag, jennyAds } = window as unknown as { gtag?: Gtag; jennyAds?: Partial<Record<string, string | null>> };
    if (type === 'consulta_enviada' || type === 'consulta_whatsapp') {
      gtag?.('event', type === 'consulta_enviada' ? 'generate_lead' : type, { page_path: location.pathname });
      if (jennyAds?.[type]) gtag?.('event', 'conversion', { send_to: jennyAds[type], ...(code ? { transaction_id: code } : {}) });
    } else if (type === 'whatsapp_click' || type === 'email_click') gtag?.('event', type, { page_path: location.pathname });
    if (!midiendo()) return;
    // En la base, una consulta por WhatsApp es un toque en WhatsApp más, con su código: el sitio no sabe si se envió.
    const propio = type === 'consulta_whatsapp' ? 'whatsapp_click' : type;
    const cuerpo = new Blob([JSON.stringify({ type: propio, path: location.pathname, code: propio === 'whatsapp_click' ? code : undefined, attribution: getAttribution() })], { type: 'application/json' });
    if (!navigator.sendBeacon?.('/api/eventos/', cuerpo)) void fetch('/api/eventos/', { method: 'POST', body: cuerpo, keepalive: true });
  } catch { /* medir nunca puede molestar a quien consulta */ }
}
