// El documento: cabecera, menú, pie y acción fija del celular. De noche se mira y en papel se escribe: cada página elige.
import type { ReactNode } from 'react';
import { phoneText } from '@/domain/pedidos';
import type { Site } from '@/domain/sitio';
import { SITE_NAME } from '@/lib/seo';
import { conTilde } from '@/lib/letra';
import { AvisoPrevio } from './AvisoPrevio';
import { type Accion, cartel, type Entrada, entrada, entradas, escribile, escribirle, instagramUrl, mensajeGeneral } from './navegacion';
import { Nombre } from './Nombre';

/** Una entrada del menú: el nexo en chico y la palabra alta. Todo junto es el enlace. */
export function EntradaDeCartel({ e, actual, wa = false, className, abre }: { e: Entrada; actual?: boolean; wa?: boolean; className?: string; abre?: string }) {
  return (
    <a className={['entrada', className].filter(Boolean).join(' ')} href={e.href} aria-current={actual ? 'page' : undefined} {...(wa ? { 'data-wa': '' } : {})} data-abre={abre}>
      <span className="nexo"><span>{e.nexo[0]}</span> <span>{e.nexo[1]}</span></span>{' '}
      <span className={['alta', 'entrada-palabra', conTilde(e.palabra)].filter(Boolean).join(' ')}>{e.palabra}</span>
    </a>
  );
}

interface Props {
  site: Site;
  /** Dirección de esta página, para marcarla en el menú. */
  ruta: string;
  /** La acción principal de la página: va en «Escribile» y en la barra fija del celular. */
  escribir: Accion;
  fondo?: 'noche' | 'papel';
  /** La portada de Inicio trae su propio menú. */
  conPortada?: boolean;
  children: ReactNode;
}
export function Marco({ site, ruta, escribir, fondo = 'noche', conPortada = false, children }: Props) {
  const es = (href: string) => href === ruta;
  const instagram = instagramUrl(site);
  const { trabajos, paraVos, producciones, jenny } = cartel(site);
  const { tiktok, links, email, emailVisible, whatsapp } = site.settings.contacto;
  const todas = entradas(site);
  const redes: Array<{ nombre: string; href: string }> = [
    ...(instagram ? [{ nombre: 'Instagram', href: instagram }] : []), ...(tiktok ? [{ nombre: 'TikTok', href: `https://www.tiktok.com/@${tiktok}` }] : []),
    ...links.flatMap((l) => (l.url ? [{ nombre: l.label, href: l.url }] : [])),
  ];
  const lista = (clase: string, conPrivacidad: boolean) => (
    <ul className={clase}>
      {todas.map((e) => <li key={e.href}><EntradaDeCartel e={e} actual={es(e.href)} /></li>)}
      {redes.map((x) => <li key={x.href}><EntradaDeCartel e={{ nexo: ['seguila', 'en'], palabra: x.nombre, href: x.href }} /></li>)}
      {conPrivacidad && <li><EntradaDeCartel e={entrada({ nombre: 'Privacidad', href: '/privacidad/' })} actual={es('/privacidad/')} /></li>}
    </ul>
  );
  return (
    <div className={`pagina ${fondo}`}>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <AvisoPrevio site={site} ruta={ruta} />
      {site.settings.sitio.notice && <aside className="aviso-sitio" aria-label="Aviso"><p>{site.settings.sitio.notice}</p></aside>}
      {!conPortada && (
        <header className="cabeza">
          <a className="logo" href="/" aria-label="Jenny Rojas, ir al inicio"><Nombre /></a>
          <nav aria-label="Principal">
            <ul className="cartel">
              {[trabajos, paraVos, producciones, ...(jenny ? [jenny] : [])].map((e) => <li key={e.href}><EntradaDeCartel e={e} actual={es(e.href)} /></li>)}
              <li><EntradaDeCartel e={escribile(escribir)} wa={escribir.wa} className="entrada-llena" /></li>
            </ul>
          </nav>
          <a className="abre" href="#pie" data-abre="menu">Menú</a>
        </header>
      )}
      <main id="contenido" tabIndex={-1}>{children}</main>

      <footer className="pie noche" id="pie">
        <nav aria-label="Todas las páginas">{lista('cartel', true)}</nav>
        <p>{SITE_NAME}. Makeup, hair &amp; brow artist en {site.settings.zona.city || 'Buenos Aires'}{whatsapp && <>. WhatsApp <a className="enlace" href={escribirle(site, mensajeGeneral(site, 'pie')).href} data-wa="">{phoneText(whatsapp)}</a></>}{email && emailVisible && <>. <a className="enlace" href={`mailto:${email}`}>{email}</a></>}</p>
      </footer>

      <dialog className="menu noche" id="menu" aria-label="Menú">
        <div className="cabeza">
          <a className="logo" href="/" aria-label="Jenny Rojas, ir al inicio"><Nombre /></a>
          <button type="button" className="abre" data-cierra="">Cerrar</button>
        </div>
        <nav aria-label="Menú">{lista('menu-lista', false)}</nav>
      </dialog>

      <aside className="barra" data-barra="" aria-label="Escribile">
        <a className={['alta', conTilde(escribir.texto)].filter(Boolean).join(' ')} href={escribir.href} {...(escribir.wa ? { 'data-wa': '' } : {})}>{escribir.texto}</a>
      </aside>
    </div>
  );
}
