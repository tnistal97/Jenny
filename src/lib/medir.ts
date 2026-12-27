// Señales de contacto, desde el navegador. Con la medición apagada no hace nada: ni cookie ni pedidos.
// Un toque en WhatsApp es una señal, no una consulta: solo un pedido guardado cuenta como conversión.
import type { SiteEventType } from '@/domain/estados';
import { getAttribution } from './atribucion';

type Gtag = (tipo: 'event', nombre: string, datos: Record<string, unknown>) => void;
/** Medición propia: solo si hay una base donde guardarla. */
export const midiendo = () => document.documentElement.dataset.medicion === 'si';

export function medir(type: SiteEventType, code?: string): void {
  try {
    const { gtag, jennyAds } = window as unknown as { gtag?: Gtag; jennyAds?: string | null };
    if (type === 'consulta_enviada') {
      gtag?.('event', 'generate_lead', { page_path: location.pathname });
      if (jennyAds) gtag?.('event', 'conversion', { send_to: jennyAds });
    } else if (type === 'whatsapp_click' || type === 'email_click') gtag?.('event', type, { page_path: location.pathname });
    if (!midiendo()) return;
    const cuerpo = new Blob([JSON.stringify({ type, path: location.pathname, code, attribution: getAttribution() })], { type: 'application/json' });
    if (!navigator.sendBeacon?.('/api/eventos/', cuerpo)) void fetch('/api/eventos/', { method: 'POST', body: cuerpo, keepalive: true });
  } catch { /* medir nunca puede molestar a quien consulta */ }
}
