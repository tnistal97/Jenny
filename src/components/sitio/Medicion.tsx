// Google Analytics y Google Ads. Apagados: no se carga nada hasta que se escriba un identificador en Ajustes.
// Nunca se envía lo que alguien escribió: solo qué botón tocó y en qué página.
import type { Settings } from '@/domain/contenido';

// Quien visita desde Europa, el Reino Unido o Suiza no se mide: allá hace falta permiso previo y no lo pedimos.
const SIN_PERMISO = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'];

export function Medicion({ medicion }: { medicion: Settings['medicion'] }) {
  const ids = [medicion.ga4Id, medicion.googleAdsId].filter((v): v is string => !!v);
  if (ids.length === 0) return null;
  // Los identificadores pasaron por su formato al guardarse: solo letras, números y guiones.
  const destino = (etiqueta: string | null) => (medicion.googleAdsId && etiqueta ? `${medicion.googleAdsId}/${etiqueta}` : null);
  const inicio = `window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
var no=navigator.globalPrivacyControl||navigator.doNotTrack==='1';
gtag('consent','default',{ad_storage:no?'denied':'granted',analytics_storage:no?'denied':'granted',ad_user_data:'denied',ad_personalization:'denied'});
gtag('consent','default',{ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',region:${JSON.stringify(SIN_PERMISO)}});
gtag('js',new Date());${ids.map((id) => `gtag('config',${JSON.stringify(id)},{allow_google_signals:false,allow_ad_personalization_signals:false});`).join('')}
window.jennyAds=${JSON.stringify({ consulta_enviada: destino(medicion.googleAdsLeadLabel), consulta_whatsapp: destino(medicion.googleAdsWhatsappLabel) })};`;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: inicio }} />
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${ids[0]}`} />
    </>
  );
}
