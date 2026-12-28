// La página de Privacidad dice lo que el sitio hace de verdad: sale de cómo está configurado hoy y no de un texto que alguien
// tenga que acordarse de cambiar. Jenny escribe aparte quién es y lo que quiera sumar.
import type { Entrega } from '@/lib/pedido';
import type { Site } from './sitio';

/** Cada párrafo empieza con su tema: «Cookies. Ninguna». */
export function privacyText(site: Pick<Site, 'settings'>, entrega: Entrega): string[] {
  const { medicion, contacto } = site.settings;
  const google = [medicion.ga4Id && 'Google Analytics', medicion.googleAdsId && 'Google Ads'].filter((x): x is string => !!x);
  const guarda = entrega === 'base';
  const porDonde = [contacto.email && `por mail a ${contacto.email}`, contacto.instagram && `por Instagram a @${contacto.instagram}`].filter(Boolean).join(' o ');
  return [
    ...(entrega === 'mensaje' && !google.length ? ['Este sitio no guarda datos tuyos. No usa cookies ni contadores de visitas.'] : []),
    guarda
      ? 'Si consultás por WhatsApp. La conversación queda en WhatsApp. El sitio anota que alguien abrió el chat, desde qué página y un código corto que viaja en el mensaje. Si llegaste por un anuncio, guarda también el código de ese anuncio; si la charla no avanza, se borra a los noventa días. Si avanza, Jenny puede anotar en su agenda privada tu nombre, tu número y lo que acordaron.'
      : 'Si consultás por WhatsApp. La conversación queda en WhatsApp. El mensaje lleva escrito desde qué página salió, para que Jenny sepa qué estabas mirando.',
    {
      mensaje: 'Si completás un formulario. Se arma un mensaje con lo que escribiste y lo enviás vos. El sitio no guarda una copia.',
      base: 'Si mandás un pedido desde el sitio. Se guarda lo que completaste: tu nombre, un modo de contacto, la fecha, el lugar y los detalles del trabajo. Se anota también desde dónde llegaste al sitio; si fue por un anuncio, con el código que ese anuncio trae.',
    }[entrega],
    ...(entrega === 'mensaje' ? [] : ['Qué es obligatorio. Lo que está marcado como obligatorio hace falta para poder responderte. Lo demás lo completás si querés.']),
    'Para qué. Solo para responderte y organizar el trabajo. Nadie vende tus datos.',
    ...(guarda ? ['Cookies. Una propia, que dura noventa días y recuerda desde dónde llegaste: por ejemplo, Instagram o un anuncio. No dice quién sos.'] : []),
    ...(google.length ? [`Google. Este sitio usa ${google.join(' y ')} para contar visitas y saber qué anuncios sirven. Google pone sus propias cookies y recibe datos de tu visita, según su política: policies.google.com/privacy. Podés bloquearlas desde tu navegador y el sitio funciona igual.${medicion.googleAdsId && guarda ? ' Si llegaste por un anuncio y la consulta avanza, Jenny le puede avisar a Google que ese anuncio sirvió: con el código del anuncio, la fecha y el importe, sin tu nombre ni tu contacto.' : ''}`] : []),
    // El servidor está en Brasil: si se muda, se cambia acá y al pie de los dos formularios.
    ...(guarda ? ['Dónde y cuánto tiempo. En un servidor en Brasil. Si la consulta no avanza, lo que te identifica se borra a los doce meses. Si terminó en un trabajo, queda en los registros de ese trabajo hasta que pidas que se borre. Las copias de seguridad guardan lo borrado hasta seis meses más, sin que nadie lo use.'] : []),
    `Tus derechos. Podés pedir gratis que te digan qué hay guardado sobre vos, cada seis meses o antes si tenés un motivo, y en cualquier momento que se corrija o que se borre. Escribile a Jenny${porDonde ? ` ${porDonde}` : ' por el mismo medio por el que consultaste'}. La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, atiende las denuncias y los reclamos de quienes vean afectados sus derechos.`,
  ];
}
