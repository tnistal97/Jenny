// El documento: cabecera, menú del celular y pie, como en la versión original.
import type { ReactNode } from 'react';
import { phoneText } from '@/domain/pedidos';
import type { Site } from '@/domain/sitio';
import { SITE_NAME } from '@/lib/seo';
import { AvisoPrevio } from './AvisoPrevio';
import { enlaceDe } from './Boton';
import { Cerrar, Instagram, Mail, TikTok, WhatsApp } from './Iconos';
import { type Accion, instagramUrl, MENU, PIE, rutaDeServicio } from './navegacion';

const ROL = 'Makeup · Hair · Brows';
const Marca = () => <><span className="marca-j" aria-hidden="true">J</span><span className="marca-texto"><span className="marca-nombre">Jenny Rojas</span><span className="marca-rol">{ROL}</span></span></>;
const Logo = () => <a className="logo" href="/"><Marca /><span className="oculto">, ir al inicio</span></a>;

interface Props {
  site: Site;
  /** Dirección de esta página, para marcarla en el menú. */
  ruta: string;
  /** La acción principal de la página: va en «Escribime». */
  escribir: Accion;
  children: ReactNode;
}
export function Marco({ site, ruta, escribir, children }: Props) {
  const instagram = instagramUrl(site);
  const { tiktok, links, email, emailVisible, whatsapp } = site.settings.contacto;
  const { neighborhood, city } = site.settings.zona;
  const mail = emailVisible ? email : null;
  const barrio = neighborhood?.replace(/,\s*/g, ' · ');
  const redes = [
    ...(whatsapp ? [{ nombre: 'WhatsApp', href: escribir.wa ? escribir.href : `https://wa.me/${whatsapp}`, wa: true, icono: <WhatsApp /> }] : []),
    ...(instagram ? [{ nombre: 'Instagram', href: instagram, wa: false, icono: <Instagram /> }] : []),
    ...(tiktok ? [{ nombre: 'TikTok', href: `https://www.tiktok.com/@${tiktok}`, wa: false, icono: <TikTok /> }] : []),
    ...(mail ? [{ nombre: 'Mail', href: `mailto:${mail}`, wa: false, icono: <Mail /> }] : []),
  ];
  const actual = (href: string) => (href === ruta ? 'page' as const : undefined);
  return (
    <div className="pagina" id="inicio">
      <a className="saltar" href="#principal">Saltar al contenido</a>
      <AvisoPrevio site={site} ruta={ruta} />
      {site.settings.sitio.notice && <aside className="aviso-sitio" aria-label="Aviso"><p>{site.settings.sitio.notice}</p></aside>}
      <header className="cabeza">
        <div className="ancho cabeza-fila">
          <Logo />
          <nav className="cabeza-menu" aria-label="Principal"><ul>{MENU.map((m) => <li key={m.href}><a href={m.href} aria-current={actual(m.href)}>{m.nombre}</a></li>)}</ul></nav>
          <a className="cabeza-escribir" {...enlaceDe(escribir)}>Escribime</a>
          <a className="abre" href="#pie" data-abre="menu" aria-label="Abrir el menú"><i /><i /><i /></a>
        </div>
      </header>
      <main id="principal" tabIndex={-1}>{children}</main>

      <footer className="pie" id="pie">
        <div className="ancho">
          <div className="pie-columnas">
            <div className="pie-marca">
              <p className="logo logo-claro"><Marca /></p>
              <p className="pie-lema">Maquillaje profesional con identidad. Belleza natural, elegante y de larga duración.</p>
              <ul className="pie-redes">{redes.map((r) => <li key={r.nombre}><a href={r.href} aria-label={r.nombre} {...(r.wa ? { 'data-wa': '' } : {})}>{r.icono}</a></li>)}</ul>
            </div>
            <nav aria-label="Todas las páginas"><h2>Navegación</h2><ul>{PIE.map((m) => <li key={m.href}><a href={m.href} aria-current={actual(m.href)}>{m.nombre}</a></li>)}</ul></nav>
            <div><h2>Servicios</h2><ul>{site.services.slice(0, 6).map((s) => <li key={s.key}><a href={rutaDeServicio(s)}>{s.name}</a></li>)}</ul></div>
            <div>
              <h2>Contacto</h2>
              <ul>
                {mail && <li><a href={`mailto:${mail}`}>{mail}</a></li>}
                {whatsapp && <li><a href={redes[0]!.href} data-wa="">WhatsApp · {phoneText(whatsapp)}</a></li>}
                {instagram && <li><a href={instagram}>@{site.settings.contacto.instagram}</a></li>}
                {links.flatMap((l) => (l.url ? [<li key={l.url}><a href={l.url}>{l.label}</a></li>] : []))}
                {barrio && <li>{barrio}</li>}
                <li>{city || 'Buenos Aires'}, Argentina</li>
              </ul>
            </div>
          </div>
          <div className="pie-legal"><p>© {new Date().getFullYear()} {SITE_NAME}. Todos los derechos reservados.</p><p>Belleza auténtica · Resultados memorables{barrio && ` · ${barrio}`}</p></div>
        </div>
      </footer>

      <dialog className="menu" id="menu" aria-label="Menú">
        <div className="ancho cabeza-fila"><Logo /><button type="button" className="cierra" data-cierra="" aria-label="Cerrar el menú"><Cerrar /></button></div>
        <nav className="ancho" aria-label="Menú"><ul>{MENU.map((m) => <li key={m.href}><a href={m.href} aria-current={actual(m.href)}>{m.nombre}</a></li>)}<li className="menu-escribir"><a {...enlaceDe(escribir)}>Escribime</a></li></ul></nav>
      </dialog>
    </div>
  );
}
