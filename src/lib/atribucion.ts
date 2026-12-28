// De dónde llegó cada visita: datos de campaña (UTM) e identificadores de clic de los anuncios. Corre en el
// navegador y guarda una cookie propia de 90 días, sin datos personales. El servidor usa classifySource().
//
// REGLA (qué pisa a qué):
// 1. El PRIMER ingreso se guarda una sola vez y no se pisa nunca: cuenta cómo conoció a Jenny (primera página,
//    de qué sitio venía, cuándo).
// 2. Cada ingreso posterior que llega DESDE UN ANUNCIO (trae un identificador de clic, o un utm_medium pago)
//    pisa al anuncio anterior. Queda solo el último.
// 3. Un ingreso posterior sin anuncio (entró directo, por Google sin anuncio, desde Instagram) no pisa nada.
// 4. Al enviar una consulta, la campaña y los identificadores salen del último anuncio, si hubo alguno, y si
//    no, del primer ingreso. La primera página, el sitio de origen y la fecha salen siempre del primer ingreso.
// Por qué: para devolverle a Google una contratación hace falta el clic de anuncio más reciente (es el que
// Google reconoce), y una visita directa de alguien que ya vino por un anuncio no tiene que borrar ese dato.
import type { Attribution } from '../db/schema';
import type { Source } from '../domain/estados';

export const ATTRIBUTION_COOKIE = 'jr_origen';
const DIAS = 90;
const CAMPOS_CAMPANA = ['utmSource', 'utmMedium', 'utmCampaign', 'utmTerm', 'utmContent', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'ttclid'] as const;
const PARAMETROS: Record<(typeof CAMPOS_CAMPANA)[number], string> = {
  utmSource: 'utm_source', utmMedium: 'utm_medium', utmCampaign: 'utm_campaign', utmTerm: 'utm_term', utmContent: 'utm_content',
  gclid: 'gclid', gbraid: 'gbraid', wbraid: 'wbraid', fbclid: 'fbclid', ttclid: 'ttclid',
};
const MEDIOS_PAGOS = /^(cpc|ppc|paid|paidsearch|paid_search|paid-social|paidsocial|paid_social|sem|display|ads?)$/i;

export type Touch = Attribution;
export interface StoredAttribution { first: Touch; lastAd?: Touch }

const hostDe = (url: string) => {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; }
};

/** Lee un ingreso: los parámetros de la dirección, la página (sin parámetros) y el dominio del que venía. */
export function readTouch(url: string, referrer: string, now: Date): Touch {
  const touch: Touch = {};
  let pagina: URL;
  try { pagina = new URL(url); } catch { return touch; }
  for (const campo of CAMPOS_CAMPANA) {
    const valor = pagina.searchParams.get(PARAMETROS[campo])?.trim().slice(0, 200);
    if (valor) touch[campo] = valor;
  }
  touch.landing = pagina.pathname.slice(0, 200);
  const origen = hostDe(referrer);
  if (origen && origen !== pagina.hostname.toLowerCase().replace(/^www\./, '')) touch.referrer = origen.slice(0, 120);
  touch.firstSeenAt = now.toISOString();
  return touch;
}

export const isAdTouch = (t: Touch) => !!(t.gclid || t.gbraid || t.wbraid || t.ttclid || (t.utmMedium && MEDIOS_PAGOS.test(t.utmMedium)));

/** Aplica la regla de arriba. Devuelve lo que hay que guardar, o null si no cambia nada. */
export function mergeTouch(stored: StoredAttribution | null, touch: Touch): StoredAttribution | null {
  if (!stored) return { first: touch };
  if (isAdTouch(touch)) return { first: stored.first, lastAd: touch };
  return null;
}

/** Lo que viaja con la consulta (`attribution` de InquiryPayload). */
export function toAttribution(stored: StoredAttribution | null): Attribution {
  if (!stored) return {};
  const campana = stored.lastAd ?? stored.first;
  const out: Attribution = {};
  for (const campo of CAMPOS_CAMPANA) if (campana[campo]) out[campo] = campana[campo];
  if (stored.first.landing) out.landing = stored.first.landing;
  if (stored.first.referrer) out.referrer = stored.first.referrer;
  if (stored.first.firstSeenAt) out.firstSeenAt = stored.first.firstSeenAt;
  return out;
}

export function parseStored(raw: string | undefined | null): StoredAttribution | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw)) as StoredAttribution;
    return v && typeof v === 'object' && v.first && typeof v.first === 'object' ? { first: v.first, ...(v.lastAd && typeof v.lastAd === 'object' ? { lastAd: v.lastAd } : {}) } : null;
  } catch {
    return null;
  }
}

const GOOGLE = /(^|\.)google\.(com|[a-z]{2}|com?\.[a-z]{2})$/;
const esDe = (host: string, ...dominios: string[]) => dominios.some((d) => host === d || host.endsWith(`.${d}`));

/**
 * Canal comercial de una consulta o de un clic. Orden: primero lo que prueba un anuncio (identificador de
 * clic), después lo que declara la campaña (UTM) y por último el sitio del que venía.
 */
export function classifySource(a: Attribution): Source {
  const fuente = (a.utmSource ?? '').toLowerCase().trim();
  const medio = (a.utmMedium ?? '').toLowerCase().trim();
  const origen = (a.referrer ?? '').toLowerCase().replace(/^www\./, '');
  const pago = MEDIOS_PAGOS.test(medio);
  const fuenteGoogle = /^(google|googleads|google_ads|google-ads|adwords|youtube)$/.test(fuente);

  if (a.gclid || a.gbraid || a.wbraid || (fuenteGoogle && pago)) return 'google_ads';
  if (a.ttclid || /^tiktok/.test(fuente)) return 'tiktok';
  if (/^(instagram|ig)$/.test(fuente) || fuente.startsWith('instagram')) return 'instagram';
  if (/^(facebook|fb)$/.test(fuente)) return 'facebook';
  if (/^(recomendacion|recomendación|referido|referida)$/.test(fuente)) return 'recomendacion';
  if (fuenteGoogle) return 'google_organico';
  // fbclid lo agregan tanto Instagram como Facebook: decide el sitio del que venía.
  if (esDe(origen, 'instagram.com')) return 'instagram';
  if (esDe(origen, 'facebook.com', 'fb.com', 'fb.me', 'messenger.com') || a.fbclid) return 'facebook';
  if (esDe(origen, 'tiktok.com')) return 'tiktok';
  if (GOOGLE.test(origen)) return 'google_organico';
  if (fuente || origen) return 'otro';
  return 'directo';
}

// ───────────────────────── navegador ─────────────────────────

const leerCookie = () => document.cookie.split('; ').find((c) => c.startsWith(`${ATTRIBUTION_COOKIE}=`))?.slice(ATTRIBUTION_COOKIE.length + 1);

/** Llamar una vez al cargar cada página (lo hace <Medicion>). Guarda el ingreso si corresponde. */
export function captureAttribution(): void {
  if (typeof document === 'undefined') return;
  const guardar = mergeTouch(parseStored(leerCookie()), readTouch(location.href, document.referrer, new Date()));
  if (!guardar) return;
  const seguro = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${ATTRIBUTION_COOKIE}=${encodeURIComponent(JSON.stringify(guardar))}; Path=/; Max-Age=${DIAS * 86_400}; SameSite=Lax${seguro}`;
}

/** Para armar el envío de una consulta o de un evento. Vacío si todavía no se guardó nada. */
export function getAttribution(): Attribution {
  if (typeof document === 'undefined') return {};
  return toAttribution(parseStored(leerCookie()));
}
