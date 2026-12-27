// El mismo rasgo de varios trabajos, a la misma distancia: los ojos con los ojos, las bocas con las bocas. Los recortes salen
// de dónde está la cara en cada foto, así que un trabajo nuevo entra solo. Con menos de tres no hay nada que comparar.
import type { CSSProperties } from 'react';
import { TRAITS } from '@/domain/estados';
import type { SiteProject } from '@/domain/sitio';
import { notaDe, rasgo } from '@/lib/encuadre';
import { Cuadro } from './Cuadro';
import { Titulo } from './Letra';
import { Tono } from './Plancha';
import { NOMBRE } from './Vistas';

export function Matriz({ titulo, bajada, trabajos }: { titulo: string; bajada: string; trabajos: readonly SiteProject[] }) {
  const elegidos = trabajos.slice(0, 5);
  if (elegidos.length < 3) return null;
  const conTono = elegidos.some((t) => TRAITS.some((r) => notaDe(t, r)?.tone));
  return (
    <section className="matriz" aria-labelledby="matriz">
      <div className="encabezado"><Titulo nivel="h2" id="matriz" texto={titulo} /><p className="bajada">{bajada}{conTono && ' Los colores están medidos en la foto.'}</p></div>
      <div className="matriz-grilla" style={{ '--n': elegidos.length } as CSSProperties}>
        {TRAITS.map((r) => <p className="matriz-rasgo" key={r}><a className="alta" href={`/portfolio/#${r}`}>{NOMBRE[r]}</a></p>)}
        {elegidos.map((t) => (
          <div className="matriz-trabajo" key={t.key}>
            {TRAITS.map((r) => <span className="matriz-celda" key={r}><Cuadro ancho={rasgo(t, r, 1.25, 230, 0.95)} vw={17} vwCel={31} alt="" /><Tono color={notaDe(t, r)?.tone} /></span>)}
            <p className="matriz-nombre"><a href={t.path}>{t.title}</a></p>
          </div>
        ))}
      </div>
    </section>
  );
}
