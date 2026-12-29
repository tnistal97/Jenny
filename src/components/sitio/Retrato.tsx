// El marco de las fotos de la versión original: llena su caja, con una calidez, un grano y una viñeta apenas visibles para que
// todas parezcan de la misma campaña. `velo` oscurece abajo cuando hay texto encima.
import type { CSSProperties, ReactNode } from 'react';
import type { SitePhoto } from '@/domain/sitio';
import { Foto } from './Foto';

interface Props {
  foto: SitePhoto; vista?: string; sizes: string; className?: string; prioridad?: boolean; alt?: string; velo?: 'suave' | 'fuerte';
  /** Nombre con el que pasa de una página a la otra: ver `@view-transition` en sitio.pcss. Uno solo por trabajo en cada página. */
  pasaA?: string; children?: ReactNode;
}
export function Retrato({ foto, vista, sizes, className, prioridad, alt, velo, pasaA, children }: Props) {
  return (
    <span className={['retrato', velo && `velo-${velo}`, className].filter(Boolean).join(' ')} style={pasaA ? { viewTransitionName: `foto-${pasaA}` } as CSSProperties : undefined}>
      <Foto foto={foto} vista={vista} sizes={sizes} prioridad={prioridad} alt={alt} cubrir />
      {children}
    </span>
  );
}
