// Metadatos y datos estructurados. Regla: se declara solo lo que la página muestra, y lo que falta no sale
// vacío: no sale. Nunca lleva calificaciones, reseñas, precios de relleno ni el nombre de quien posa.
import type { Metadata } from 'next';
import { phoneText } from '@/domain/pedidos';
import { isPosing, plainRole, type Site, type SitePhoto, type SiteProject, type SiteService } from '@/domain/sitio';

export const SITE_NAME = 'Jenny Rojas Makeup';

export interface PageMeta { /** Código de Search Console: va solo en Inicio. */ searchConsole?: string | null; title: string; description: string; path: string; index: boolean; photo?: SitePhoto | null; imageAlt?: string }
/** `puede`: solo producción, con el sitio habilitado, se muestra en los buscadores. */
export function buildMetadata(origin: string, puede: boolean, m: PageMeta): Metadata {
  const url = `${origin}${m.path}`;
  // Una foto chica no se agranda para compartir: su ancho verdadero está en el nombre del archivo.
  const ancho = Number(m.photo?.share?.match(/-compartir-(\d+)\./)?.[1] ?? 1200);
  const imagen = m.photo?.share ? { url: `${origin}${m.photo.share}`, width: ancho, height: Math.round((ancho * 630) / 1200), alt: m.imageAlt ?? m.photo.views.completa?.alt ?? '' } : { url: `${origin}/compartir.png`, width: 1200, height: 630, alt: 'Jenny Rojas, makeup, hair & brow artist en Buenos Aires' };
  return {
    metadataBase: new URL(origin),
    title: { absolute: m.title }, description: m.description,
    alternates: { canonical: url },
    robots: puede && m.index ? { index: true, follow: true, 'max-image-preview': 'large' } : { index: false, follow: true },
    openGraph: { type: 'website', locale: 'es_AR', siteName: SITE_NAME, url, title: m.title, description: m.description, images: [imagen] },
    twitter: { card: 'summary_large_image', title: m.title, description: m.description, images: [imagen.url] },
    formatDetection: { telephone: false, email: false, address: false },
    ...(m.searchConsole ? { verification: { google: m.searchConsole } } : {}),
  };
}

// ───────────────────────── datos estructurados ─────────────────────────

type Nodo = Record<string, unknown>;
const jenny = (origin: string) => ({ '@type': 'Person', '@id': `${origin}/#jenny`, name: 'Jenny Rojas' });
const redes = (site: Site) => [
  site.settings.contacto.instagram && `https://www.instagram.com/${site.settings.contacto.instagram}/`,
  site.settings.contacto.tiktok && `https://www.tiktok.com/@${site.settings.contacto.tiktok}`,
  ...site.settings.contacto.links.map((l) => l.url),
].filter((v): v is string => !!v);
/** Su WhatsApp y su mail, si el sitio los muestra: están escritos en Contacto y al pie de cada página. */
const contacto = ({ settings: { contacto: c } }: Site): Nodo => ({ ...(c.whatsapp ? { telephone: phoneText(c.whatsapp) } : {}), ...(c.email && c.emailVisible ? { email: c.email } : {}) });
const persona = (site: Site, origin: string): Nodo => ({
  ...jenny(origin), jobTitle: 'Makeup, hair & brow artist', // Mientras su página le pide a Google no aparecer, su dirección es Inicio.
  url: `${origin}${site.pages['sobre-jenny'].seo.index ? '/sobre-jenny/' : '/'}`, knowsAbout: ['Maquillaje', 'Peinado', 'Cejas'], ...contacto(site), ...(redes(site).length ? { sameAs: redes(site) } : {}),
});
const grafo = (...nodos: Nodo[]): Nodo => ({ '@context': 'https://schema.org', '@graph': nodos });
export const breadcrumbs = (origin: string, items: Array<[string, string]>): Nodo => ({
  '@type': 'BreadcrumbList', itemListElement: [['Inicio', '/'], ...items].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${origin}${path}` })),
});

export function homeLd(site: Site, origin: string): Nodo {
  const { address, city } = site.settings.zona;
  return grafo(
    { '@type': 'WebSite', '@id': `${origin}/#sitio`, url: `${origin}/`, name: SITE_NAME, alternateName: 'Jenny Rojas', inLanguage: 'es-AR' },
    persona(site, origin),
    // Un negocio local tiene una dirección física publicada. Si no, es una persona que presta servicios.
    ...(address ? [{ '@type': 'BeautySalon', '@id': `${origin}/#estudio`, name: SITE_NAME, url: `${origin}/`, founder: jenny(origin), ...contacto(site), address: { '@type': 'PostalAddress', streetAddress: address, addressLocality: city || 'Buenos Aires', addressCountry: 'AR' } }] : []),
  );
}
export const serviceLd = (s: SiteService, site: Site, origin: string): Nodo => grafo(
  // La zona se declara recién cuando Jenny dijo cómo atiende: hasta entonces no consta.
  { '@type': 'Service', '@id': `${origin}${s.path}#servicio`, name: s.heading, serviceType: s.name, url: `${origin}${s.path}`, provider: jenny(origin), ...(site.settings.zona.mode ? { areaServed: [site.settings.zona.neighborhood, site.settings.zona.city].filter(Boolean).join(', ') } : {}) },
  breadcrumbs(origin, [[s.name, s.path!]]),
);
/** Quien hizo algo en la foto. */
const OFICIO = /foto|video|filma|camara|pelo|peina|hair|estilis|styling|vestuario|producc|direcc|arte|cejas|brow|unas|nail|retoque/;
export function projectLd(p: SiteProject, origin: string): Nodo {
  const url = `${origin}${p.path}`;
  const equipo = p.credits.filter((c) => OFICIO.test(plainRole(c.role)) && !isPosing(c.role)).map((c) => ({ '@type': 'Role', roleName: c.role, contributor: { '@type': 'Person', name: c.name } }));
  const fotografo = p.credits.find((c) => /fotograf/.test(plainRole(c.role)));
  const mayor = p.cover.photo.views.completa?.files.at(-1);
  // Jenny es la autora del maquillaje; quien fotografió es el autor de la imagen. Sin ese nombre no se declara la imagen.
  const imagen = fotografo && mayor ? { '@type': 'ImageObject', '@id': `${url}#foto-1`, contentUrl: `${origin}${mayor.webp}`, creator: { '@type': 'Person', name: fotografo.name }, creditText: `Foto: ${fotografo.name}. Maquillaje: Jenny Rojas` } : null;
  return grafo(
    { '@type': 'CreativeWork', '@id': `${url}#trabajo`, name: p.title, description: p.summary, genre: 'Maquillaje', url, creator: jenny(origin), ...(equipo.length ? { contributor: equipo } : {}), ...(imagen ? { image: { '@id': imagen['@id'] } } : {}) },
    ...(imagen ? [imagen] : []), breadcrumbs(origin, [['Portfolio', '/portfolio/'], [p.title, p.path]]),
  );
}
export const profileLd = (site: Site, origin: string): Nodo => ({ '@context': 'https://schema.org', '@type': 'ProfilePage', url: `${origin}/sobre-jenny/`, inLanguage: 'es-AR', mainEntity: persona(site, origin) });

/** El contenido de un <script type="application/ld+json">. Con «<» escapado, un texto no puede cerrar la etiqueta. */
export const ldJson = (nodo: Nodo) => JSON.stringify(nodo).replace(/</g, '\\u003c');
