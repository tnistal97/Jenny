import type { MetadataRoute } from 'next';
import { isProduction, siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';

// Lo que no tiene que aparecer en Google lleva «noindex» en su página. Acá no se bloquea nada por eso: si el buscador
// no puede entrar, tampoco lee el «noindex» ni sigue las redirecciones de las direcciones viejas. El panel no se nombra,
// porque anotarlo sería señalarlo.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const abierto = isProduction() && (await getSite()).settings.sitio.indexable;
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: '/api/' },
      // Google-Extended no cambia la aparición en el buscador: evita que las fotos entrenen modelos. Son caras de otras personas.
      { userAgent: ['Google-Extended', 'GPTBot', 'CCBot'], disallow: '/' },
    ],
    ...(abierto ? { sitemap: `${siteUrl()}/sitemap.xml` } : {}),
  };
}
