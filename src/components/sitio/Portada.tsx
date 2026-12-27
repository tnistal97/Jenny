// La portada es un afiche: el crédito del alto de la foto y, al pie, el menú escrito como bloque de créditos. En el celular
// la cara va entera y de borde a borde, y debajo su nombre. Sin ninguna foto que se pueda mostrar, el afiche es solo letra.
import type { CSSProperties } from 'react';
import type { Site, SiteImage, SiteProject } from '@/domain/sitio';
import { cara, type Ventana } from '@/lib/encuadre';
import { conTilde } from '@/lib/letra';
import { oficioDe } from './Creditos';
import { Cuadro } from './Cuadro';
import { Pila } from './Letra';
import { EntradaDeCartel } from './Marco';
import { type Accion, cartel, escribile } from './navegacion';

export interface Afiche { imagen: SiteImage; ancho: Ventana; celular: Ventana; t: SiteProject | undefined }
/** Menos ancha que esto, una foto no llena la portada sin verse blanda. */
const MINIMO = 480;
function afiche(site: Pick<Site, 'projects'>, imagen: SiteImage | null | undefined): Afiche | null {
  if (!imagen) return null;
  const ancho = cara(imagen.photo, 1.5, 900, 2.7);
  return ancho.tope < MINIMO ? null : { imagen, ancho, celular: cara(imagen.photo, 1.2, 420, 2), t: site.projects.find((p) => p.photos.some((f) => f.photo.id === imagen.photo.id)) };
}
/**
 * La portada de Inicio. Manda la foto que eligió Jenny; si a esa le falta un permiso, va la de sus trabajos que muestre la
 * cara más grande sin verse blanda. Una foto que está de prestado no puede ser portada.
 */
export function aficheDeInicio(site: Pick<Site, 'pages' | 'projects' | 'preview'>): Afiche | null {
  const elegida = afiche(site, site.pages.inicio.photos.portada);
  if (elegida) return elegida;
  const px = (a: Afiche) => Math.min(a.ancho.tope, 1000) * a.ancho.cara;
  return site.projects.flatMap((p) => p.photos[0]!).filter((f) => site.preview || !f.photo.provisional).flatMap((f) => afiche(site, f) ?? []).sort((a, b) => px(b) - px(a))[0] ?? null;
}

export function Portada({ site, a, titulo, escribir }: { site: Site; a: Afiche | null; titulo: string; escribir: Accion }) {
  const { trabajos, paraVos, producciones, jenny } = cartel(site);
  const llena = escribile(escribir);
  const credito = <Pila className="credito" renglones={[{ texto: oficioDe(a?.t) }, { texto: 'Jenny', clase: 'de-jenny' }, { texto: 'Rojas', clase: 'de-jenny' }]} />;
  return (
    <div className={a ? 'portada' : 'portada portada-sola'} style={a ? { '--tope': `${a.ancho.tope}px`, '--nitido': `${Math.floor(a.ancho.tope / a.ancho.forma)}px` } as CSSProperties : undefined}>
      <div className="afiche">
        {credito}
        {a && (
          <a className="afiche-foto" href={a.t?.path ?? '/portfolio/'}>
            <Cuadro ancho={a.ancho} celular={a.celular} vw={70} vwCel={104} prioridad />
            <span className="oculto">{a.t ? `Ver el trabajo: ${a.t.title}` : 'Ver los trabajos'}</span>
          </a>
        )}
      </div>
      <h1 className="portada-oficio"><span className="oculto">Jenny Rojas. </span>{titulo}</h1>
      <nav className="portada-menu" aria-label="Principal">
        <ul className="cartel">
          <li className="puerta-vos"><EntradaDeCartel e={paraVos} /></li>
          <li className="puerta-marcas"><EntradaDeCartel e={producciones} /></li>
          <li className="puerta-trabajos"><EntradaDeCartel e={trabajos} /></li>
          <li className="solo-ancho puerta-jenny"><EntradaDeCartel e={jenny} /></li>
          <li className="solo-celular"><EntradaDeCartel e={{ nexo: ['todo', 'el'], palabra: 'Menú', href: '#pie' }} abre="menu" /></li>
          <li className="puerta-escribile" data-contacto="">
            <a className="entrada entrada-llena" href={llena.href} {...(escribir.wa ? { 'data-wa': '' } : {})}>
              <span className="nexo"><span>{llena.nexo[0]}</span> <span>{llena.nexo[1]}</span></span>{' '}
              <span className={['alta', 'entrada-palabra', conTilde(llena.palabra)].filter(Boolean).join(' ')}>{llena.palabra}<span className="solo-celular"> a Jenny</span></span>
            </a>
          </li>
        </ul>
      </nav>
    </div>
  );
}
