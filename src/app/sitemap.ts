import type { MetadataRoute } from 'next';
import { PAGES } from '@/domain/paginas';
import { pageInGoogle } from '@/domain/sitio';
import { isProduction, siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';

/** Solo lo que se puede indexar. Las fechas no van: las que no son ciertas le enseñan a Google a ignorarlas. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSite();
  if (!isProduction() || !site.settings.sitio.indexable) return [];
  const url = (path: string) => `${siteUrl()}${path}`;
  return [
    ...(['inicio', 'portfolio', 'producciones', 'sobre-jenny', 'contacto', 'servicios', 'privacidad'] as const).filter((k) => pageInGoogle(site, k)).map((k) => ({ url: url(PAGES[k].path) })),
    ...site.services.filter((s) => s.path && s.seo.index).map((s) => ({ url: url(s.path!) })),
    ...site.projects.filter((p) => p.indexable).map((p) => ({ url: url(p.path), images: p.photos.flatMap((f) => { const v = f.photo.views[f.view]?.files.at(-1); return v ? [url(v.webp)] : []; }) })),
  ];
}
