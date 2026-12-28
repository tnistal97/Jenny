// Una foto con todos sus tamaños, en AVIF y WebP. No recorta por CSS salvo que se pida `cubrir`: los encuadres
// ya vienen hechos.
import type { CSSProperties, ReactNode } from 'react';
import { type ImageView, type SiteImage, type SitePhoto } from '@/domain/sitio';

interface Props {
  foto: SitePhoto; vista?: string;
  /** Ancho que ocupa en pantalla, para que el navegador elija el archivo justo. */
  sizes: string;
  /** Solo la foto principal de la primera pantalla. */
  prioridad?: boolean;
  /** Llena su contenedor alrededor del punto de interés. */
  cubrir?: boolean;
  /** Vacío si es decorativa o ya está descripta al lado. */
  alt?: string;
  className?: string; style?: CSSProperties;
}

export const vistaDe = (foto: SitePhoto, vista = 'completa'): ImageView => foto.views[vista] ?? foto.views.completa!;
export const fuentes = (v: ImageView, formato: 'avif' | 'webp') => v.files.flatMap((f) => { const url = f[formato]; return url ? [`${url} ${f.width}w`] : []; }).join(', ');

export function Foto({ foto, vista = 'completa', sizes, prioridad = false, cubrir = false, alt, className, style }: Props) {
  const v = vistaDe(foto, vista);
  const mayor = v.files.at(-1)!;
  const avif = fuentes(v, 'avif');
  return (
    <picture style={{ display: 'contents' }}>
      {avif && <source type="image/avif" srcSet={avif} sizes={sizes} />}
      <img
        src={mayor.webp} srcSet={fuentes(v, 'webp')} sizes={sizes} width={mayor.width} height={mayor.height} alt={alt ?? v.alt}
        loading={prioridad ? 'eager' : 'lazy'} fetchPriority={prioridad ? 'high' : undefined} decoding={prioridad ? 'sync' : 'async'}
        className={['foto', className].filter(Boolean).join(' ')}
        style={{ backgroundColor: v.color, ...(cubrir ? { width: '100%', height: '100%', objectFit: 'cover', objectPosition: v === foto.views.completa ? `${foto.focal.x}% ${foto.focal.y}%` : undefined } : {}), ...style }}
      />
    </picture>
  );
}

interface VisorProps extends Omit<Props, 'foto' | 'vista' | 'sizes'> {
  imagen: SiteImage; serie: string; epigrafe?: string; credito?: string;
  /** Encuadre que se abre en grande, si no es el mismo. */
  abre?: string;
  sizes?: string;
  /** Lo que se ve en la página, si no es la foto tal cual: un Cuadro. */
  children?: ReactNode;
}
/** Una foto que se abre a pantalla completa. Es un enlace al archivo grande: sin JavaScript también abre. */
export function FotoVisor({ imagen, serie, epigrafe, credito = '', abre, children, className, style, sizes = '100vw', ...foto }: VisorProps) {
  const grande = vistaDe(imagen.photo, abre ?? imagen.view);
  const mayor = grande.files.at(-1)!;
  return (
    <a
      href={mayor.webp} className={['foto-visor', className].filter(Boolean).join(' ')} style={style} data-visor={serie} data-srcset={fuentes(grande, 'webp')} data-ancho={mayor.width} data-alto={mayor.height}
      data-alt={grande.alt} data-epigrafe={epigrafe ?? imagen.caption} data-credito={credito}
    >
      {children ?? <Foto foto={imagen.photo} vista={imagen.view} sizes={sizes} {...foto} />}
      <span className="oculto">Ver a pantalla completa</span>
    </a>
  );
}
