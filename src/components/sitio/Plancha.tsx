// La plancha: todas las caras del mismo tamaño y a la misma distancia, cada una con su palabra. Es la lectura rápida. Con
// texto, además dice qué se hizo en ese rasgo y muestra su color, medido en la foto.
import type { CSSProperties } from 'react';
import type { SiteProject } from '@/domain/sitio';
import type { Ventana } from '@/lib/encuadre';
import { cifra, medir } from '@/lib/letra';
import { Cuadro } from './Cuadro';

export interface Pieza { t: SiteProject; v: Ventana; /** En el celular, si es otra, y si ocupa todo el ancho en vez de la mitad. */ celular?: Ventana; ancha?: boolean; texto?: string; tono?: string | null }
export const Tono = ({ color }: { color: string | null | undefined }) => (color ? <i className="tono" style={{ background: color }} aria-hidden="true" /> : null);

export function Plancha({ piezas, nivel: Titulo = 'h3', enFila = false, grande = false }: { piezas: readonly Pieza[]; nivel?: 'h2' | 'h3'; /** Para mirar de cerca, con su título, aunque todavía no haya texto. */ grande?: boolean; /** En pantalla ancha, todas en un renglón, de margen a margen. */ enFila?: boolean }) {
  const conTexto = grande || piezas.some((p) => p.texto);
  return (
    <ul className={['plancha', conTexto && 'plancha-leida', enFila && 'plancha-en-fila'].filter(Boolean).join(' ')} style={enFila ? { '--n': piezas.length } as CSSProperties : undefined}>
      {piezas.map(({ t, v, celular, ancha, texto, tono }) => (
        <li key={t.key} className="pieza">
          <Cuadro ancho={v} celular={celular} vw={enFila ? 96 / piezas.length : conTexto ? 24 : 13} vwCel={ancha ? 96 : celular || conTexto ? 48 : 24} alt="" />
          <span className="alta pieza-palabra" style={{ '--k': cifra(medir(t.word).k) } as CSSProperties} aria-hidden="true">{t.word}</span>
          <Titulo className="pieza-titulo"><a href={t.path}><span>{t.title}</span></a></Titulo>
          {texto && <p className="pieza-texto"><Tono color={tono} />{texto}</p>}
        </li>
      ))}
    </ul>
  );
}
