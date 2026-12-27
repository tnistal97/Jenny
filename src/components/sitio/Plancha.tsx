// La plancha: todas las caras del mismo tamaño y a la misma distancia, cada una con su palabra. Es la lectura rápida. Con
// texto, además dice qué se hizo en ese rasgo y muestra su color, medido en la foto.
import type { CSSProperties } from 'react';
import type { SiteProject } from '@/domain/sitio';
import type { Ventana } from '@/lib/encuadre';
import { cifra, medir } from '@/lib/letra';
import { Cuadro } from './Cuadro';

export interface Pieza { t: SiteProject; v: Ventana; texto?: string; tono?: string | null }
export const Tono = ({ color }: { color: string | null | undefined }) => (color ? <i className="tono" style={{ background: color }} aria-hidden="true" /> : null);

export function Plancha({ piezas, nivel: Titulo = 'h3', enFila = false }: { piezas: readonly Pieza[]; nivel?: 'h2' | 'h3'; /** En pantalla ancha, todas en un renglón, de margen a margen. */ enFila?: boolean }) {
  const conTexto = piezas.some((p) => p.texto);
  return (
    <ul className={['plancha', conTexto && 'plancha-leida', enFila && 'plancha-en-fila'].filter(Boolean).join(' ')} style={enFila ? { '--n': piezas.length } as CSSProperties : undefined}>
      {piezas.map(({ t, v, texto, tono }) => (
        <li key={t.key} className="pieza">
          <Cuadro ancho={v} vw={conTexto ? 24 : 13} vwCel={conTexto ? 48 : 24} alt="" />
          <span className="alta pieza-palabra" style={{ '--k': cifra(medir(t.word).k) } as CSSProperties} aria-hidden="true">{t.word}</span>
          <Titulo className="pieza-titulo"><a href={t.path}><span>{t.title}</span></a></Titulo>
          {texto && <p className="pieza-texto"><Tono color={tono} />{texto}</p>}
        </li>
      ))}
    </ul>
  );
}
