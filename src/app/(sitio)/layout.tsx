import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { Comportamiento } from '@/components/sitio/Comportamiento';
import { Estilos } from '@/components/sitio/Estilos';
import { Medicion } from '@/components/sitio/Medicion';
import { panelReady } from '@/server/env';
import { getSite } from '@/server/sitio';

export const metadata: Metadata = { icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/favicon.ico', sizes: '32x32' }], apple: '/icono-180.png' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#020202' };

// Las páginas se cambian con enlaces comunes: son estáticas y livianas. El navegador va pidiendo la próxima apenas el dedo
// o el cursor se apoya en el enlace. Nunca una dirección que haga algo.
const ANTICIPO = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: ['/api/*', '/panel/*', '/media/*', '/fotos/*', '/images/*'] } }] }, eagerness: 'moderate' }] });

export default async function Layout({ children }: { children: ReactNode }) {
  for (const letra of ['six-caps-1', 'special-gothic-1']) preload(`/tipografias/${letra}.woff2`, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const site = await getSite();
  return (
    // Con base de datos se cuentan los contactos: qué se tocó y desde qué página, nunca quién. Sin ella, nada.
    <html lang="es-AR" data-medicion={panelReady() && !site.preview ? 'si' : undefined}>
      <head><Estilos /></head>
      <body>
        {children}
        <Comportamiento />
        {!site.preview && <Medicion medicion={site.settings.medicion} />}
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: ANTICIPO }} />
      </body>
    </html>
  );
}
