// Lo que comparten las páginas del sitio: metadatos, datos estructurados y a dónde va lo que alguien escribe.
import 'server-only';
import type { Metadata, Viewport } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { pageInGoogle, type Site } from '@/domain/sitio';
import type { PageKey } from '@/domain/paginas';
import { PAGES } from '@/domain/paginas';
import { buildMetadata, ldJson, type PageMeta } from '@/lib/seo';
import { renamedPath } from '@/server/direcciones';
import { deliveryMode } from '@/server/entrega';
import { isProduction, siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';

/** Las páginas en papel pintan también la barra del navegador. */
export const enPapel: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#efede6' };

export const metadatos = (site: Site, m: PageMeta): Metadata => buildMetadata(siteUrl(), isProduction() && !site.preview && site.settings.sitio.indexable, m);
export async function metadatosDePagina(key: PageKey, foto?: PageMeta['photo']): Promise<Metadata> {
  const site = await getSite();
  return metadatos(site, { ...site.pages[key].seo, index: pageInGoogle(site, key), path: PAGES[key].path, photo: foto, ...(key === 'inicio' ? { searchConsole: site.settings.medicion.searchConsole } : {}) });
}
export const Ld = ({ nodo }: { nodo: Parameters<typeof ldJson>[0] }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(nodo) }} />;
/** Lo que necesitan los dos formularios. */
export const destino = (site: Site) => ({ entrega: deliveryMode(), whatsapp: site.settings.contacto.whatsapp, instagram: site.settings.contacto.instagram });

/** Una dirección que no existe: si es la de algo que cambió de nombre, lleva a la nueva. */
export async function noEsta(path: string): Promise<never> {
  const nueva = await renamedPath(path);
  if (nueva) permanentRedirect(nueva);
  notFound();
}
