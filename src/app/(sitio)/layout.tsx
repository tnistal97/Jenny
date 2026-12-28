import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { Comportamiento } from '@/components/sitio/Comportamiento';
import { Estilos } from '@/components/sitio/Estilos';
import { Medicion } from '@/components/sitio/Medicion';
import { panelReady } from '@/server/env';
import { getSite } from '@/server/sitio';

export const metadata: Metadata = { icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/favicon.ico', sizes: '32x32' }], apple: '/icono-180.png' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#f7f2ec' };

// Las páginas se cambian con enlaces comunes: son estáticas y livianas. El navegador va pidiendo la próxima apenas el dedo
// o el cursor se apoya en el enlace. Nunca una dirección que haga algo.
const ANTICIPO = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: ['/api/*', '/panel/*', '/media/*', '/fotos/*', '/images/*'] } }] }, eagerness: 'moderate' }] });

// Lo que aparece al llegar con el scroll (Aparece.tsx) y el fondo de la cabecera. Va suelto y chico, antes que React: así nada
// parpadea al cargar, y si un guion fallara la página se ve entera. Sin JavaScript nunca se esconde nada.
const MUEVE = `(function(d,w){var r=d.documentElement;if(!w.IntersectionObserver)return;r.classList.add('js');
var o=new IntersectionObserver(function(l){l.forEach(function(x){if(x.isIntersecting||x.boundingClientRect.top<0){x.target.setAttribute('data-visto','');o.unobserve(x.target)}})},{rootMargin:'0px 0px -8% 0px',threshold:.08});
function mira(){d.querySelectorAll('[data-aparece]:not([data-visto])').forEach(function(e){o.observe(e)})}
function baja(){r.classList.toggle('bajo',w.scrollY>24)}
d.addEventListener('DOMContentLoaded',mira);baja();w.addEventListener('scroll',baja,{passive:true});
d.addEventListener('focusin',function(e){var a=e.target.closest&&e.target.closest('[data-aparece]');if(a)a.setAttribute('data-visto','')});
w.addEventListener('beforeprint',function(){r.classList.remove('js')})})(document,window)`;

export default async function Layout({ children }: { children: ReactNode }) {
  for (const letra of ['playfair-1', 'playfair-italica-1', 'jost-1']) preload(`/tipografias/${letra}.woff2`, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const site = await getSite();
  return (
    // Con base de datos se cuentan los contactos: qué se tocó y desde qué página, nunca quién. Sin ella, nada.
    <html lang="es-AR" data-medicion={panelReady() && !site.preview ? 'si' : undefined} suppressHydrationWarning>
      <head><Estilos /><script dangerouslySetInnerHTML={{ __html: MUEVE }} /></head>
      <body>
        {children}
        <Comportamiento />
        {!site.preview && <Medicion medicion={site.settings.medicion} />}
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: ANTICIPO }} />
      </body>
    </html>
  );
}
