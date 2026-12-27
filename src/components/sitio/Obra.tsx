// Un trabajo en grande: su fila de afiche (ver lib/cartel.ts) y, debajo, qué se hizo y quién.
import type { CSSProperties } from 'react';
import type { SiteProject } from '@/domain/sitio';
import { type Acerca, cuantosEnGrande, type Fila, fila } from '@/lib/cartel';
import { cara } from '@/lib/encuadre';
import { Creditos } from './Creditos';
import { Cuadro } from './Cuadro';
import { Palabra } from './Letra';
import { Plancha } from './Plancha';

export function Obra({ f, nivel: Titulo = 'h2', prioridad = false }: { f: Fila; nivel?: 'h2' | 'h3'; prioridad?: boolean }) {
  const { t, general, cerca, parada, rasgo } = f;
  const parte = (forma: number) => (forma / f.suma) * 96;
  const alLado = cerca ?? rasgo;
  return (
    <article className={['obra', f.alReves && 'al-reves'].filter(Boolean).join(' ')} id={t.key} style={{ '--suma': f.suma, '--tope': `${f.tope}px`, '--largo': `${f.largo}px`, '--sumac': f.sumaCel, '--en': f.e, '--tilde': f.sube } as CSSProperties}>
      <div className="obra-fila" aria-hidden="true">
        <Cuadro className="obra-general" pasaA={t.key} ancho={general} celular={parada} vw={parte(general.forma)} prioridad={prioridad} />
        <Palabra texto={t.word} />
        {alLado && <Cuadro className={['obra-cerca', !cerca && 'solo-celular', !rasgo && 'solo-ancho'].filter(Boolean).join(' ')} ancho={cerca ?? alLado} celular={rasgo ?? alLado} vw={parte(alLado.forma)} vwCel={(alLado.forma / f.sumaCel) * 94} />}
      </div>
      <div className="obra-pie">
        <Titulo className="obra-titulo"><a href={t.path}>{t.title}</a></Titulo>
        {t.summary && <p className="obra-que">{t.summary}</p>}
        <Creditos t={t} breve />
      </div>
    </article>
  );
}

export const Obras = ({ trabajos, nivel, prioridad = false, acerca }: { trabajos: readonly SiteProject[]; nivel?: 'h2' | 'h3'; prioridad?: boolean; acerca?: Acerca }) => (
  <div className="obras">{trabajos.map((t, i) => <Obra key={t.key} f={fila(t, i, acerca)} nivel={nivel} prioridad={prioridad && i === 0} />)}</div>
);

/** Los trabajos enteros: hasta nueve, todos en grande. Con más, los primeros en grande y el resto de un vistazo. */
export function Enteros({ trabajos }: { trabajos: readonly SiteProject[] }) {
  const corte = cuantosEnGrande(trabajos.length);
  const resto = trabajos.slice(corte);
  return (
    <>
      <Obras trabajos={trabajos.slice(0, corte)} prioridad />
      {resto.length > 0 && (
        <section className="mas" aria-labelledby="mas">
          <h2 id="mas" className="subtitulo alta con-tilde">Más trabajos</h2>
          <Plancha piezas={resto.map((t) => ({ t, v: cara(t.cover.photo, 0.8, 200, 1.75) }))} nivel="h3" />
        </section>
      )}
    </>
  );
}
