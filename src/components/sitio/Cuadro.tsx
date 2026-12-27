// Una ventana sobre una foto (ver lib/encuadre.ts): el marco tiene la forma justa y la imagen se acomoda adentro, sin
// deformarse ni pasarse de nítida. En el celular puede ser otra ventana, hasta de otra foto.
import type { CSSProperties } from 'react';
import type { Ventana } from '@/lib/encuadre';
import { fuentes, vistaDe } from './Foto';

const CELULAR = '(max-width: 47.99rem)';
/** En una pantalla de tres puntos por píxel, dos alcanzan, y nunca más de los que la foto tiene de verdad: llega antes y se ve igual. */
const TRIPLE = '(min-resolution: 2.5dppx)';
const pc = (n: number) => `${+(n * 100).toFixed(2)}%`;

interface Props {
  ancho: Ventana; celular?: Ventana;
  /** Qué parte del ancho de la ventana ocupa, de 0 a 100, en pantalla ancha y en el celular. */
  vw: number; vwCel?: number;
  /** En pantalla ancha, si deja de crecer antes: hasta cuántos px. */
  hasta?: number;
  /** Solo la foto principal de la primera pantalla. */
  prioridad?: boolean;
  /** Vacío si es decorativa o ya está descripta al lado. */
  alt?: string;
  className?: string;
  /** La clave de su trabajo, si al entrar a la ficha esta foto pasa a ser la de allá. Una sola por trabajo en cada página. */
  pasaA?: string;
}
/** Dos páginas con una foto del mismo nombre: el navegador lleva una hasta la otra (ver `@view-transition` en sitio.pcss). */
export const nombreDeFoto = (clave: string): CSSProperties => ({ viewTransitionName: `foto-${clave}` });

export function Cuadro({ ancho: a, celular: c = a, vw, vwCel = 100, hasta = Infinity, prioridad = false, alt, className, pasaA }: Props) {
  const [va, vc] = [vistaDe(a.foto, a.vista), vistaDe(c.foto, c.vista)];
  const ocupa = (v: Ventana, n: number, px = Infinity) => `min(${Math.ceil(n * v.escala)}vw, ${Math.ceil(Math.min(v.tope, px) * v.escala)}px)`;
  const enCelular = (si = '') => `${si}${TRIPLE} min(${Math.ceil(vwCel * c.escala * 0.67)}vw, ${Math.ceil((vc.sharp * 1.05) / 3)}px), ${si.replace(' and ', ' ')}${ocupa(c, vwCel)}`;
  const otra = va !== vc;
  const sizes = otra ? ocupa(a, vw, hasta) : `${enCelular(`${CELULAR} and `)}, ${ocupa(a, vw, hasta)}`;
  const mayor = va.files.at(-1)!;
  const avif = fuentes(va, 'avif');
  const marco = { '--f': +a.forma.toFixed(4), '--z': +a.escala.toFixed(4), '--cx': +((0.5 - a.x) / a.escala).toFixed(4), '--e': pc(a.escala), '--x': pc(a.x), '--y': pc(a.y), '--fc': +c.forma.toFixed(4), '--ec': pc(c.escala), '--xc': pc(c.x), '--yc': pc(c.y), backgroundColor: va.color, ...(pasaA ? nombreDeFoto(pasaA) : {}) } as CSSProperties;
  return (
    <span className={['cuadro', className].filter(Boolean).join(' ')} style={marco}>
      <picture>
        {otra && (['avif', 'webp'] as const).map((f) => fuentes(vc, f) && <source key={f} media={CELULAR} type={`image/${f}`} srcSet={fuentes(vc, f)} sizes={enCelular()} width={vc.width} height={vc.height} />)}
        {avif && <source type="image/avif" srcSet={avif} sizes={sizes} />}
        <img
          src={mayor.webp} srcSet={fuentes(va, 'webp')} sizes={sizes} width={mayor.width} height={mayor.height} alt={alt ?? va.alt}
          loading={prioridad ? 'eager' : 'lazy'} fetchPriority={prioridad ? 'high' : undefined} decoding={prioridad ? 'sync' : 'async'}
        />
      </picture>
    </span>
  );
}
