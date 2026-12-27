// Un trabajo en grande: su fila de afiche (ver lib/cartel.ts) y, debajo, qué se hizo y quién.
import type { CSSProperties } from 'react';
import type { SiteProject } from '@/domain/sitio';
import { cuantosEnGrande, type Fila, fila } from '@/lib/cartel';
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
    <article className="obra" id={t.key}>
      <div className={['obra-fila', f.alReves && 'al-reves'].filter(Boolean).join(' ')} style={{ '--suma': f.suma, '--tope': `${f.tope}px`, '--sumac': f.sumaCel, '--en': f.e, '--tilde': f.sube } as CSSProperties} aria-hidden="true">
        <Cuadro className="obra-general" ancho={general} celular={parada} vw={parte(general.forma)} prioridad={prioridad} alt="" />
        <Palabra texto={t.word} />
        {alLado && <Cuadro className={['obra-cerca', !cerca && 'solo-celular', !rasgo && 'solo-ancho'].filter(Boolean).join(' ')} ancho={cerca ?? alLado} celular={rasgo ?? alLado} vw={parte(alLado.forma)} vwCel={(alLado.forma / f.sumaCel) * 94} alt="" />}
      </div>
      <div className="obra-pie">
        <Titulo className="obra-titulo"><a href={t.path}>{t.title}</a></Titulo>
        {t.summary && <p className="obra-que">{t.summary}</p>}
        <Creditos t={t} breve />
      </div>
    </article>
  );
}

export const Obras = ({ trabajos, nivel, prioridad = false, desde = 0 }: { trabajos: readonly SiteProject[]; nivel?: 'h2' | 'h3'; prioridad?: boolean; /** Para que dos listas seguidas alternen el lado. */ desde?: number }) => (
  <div className="obras">{trabajos.map((t, i) => <Obra key={t.key} f={fila(t, i + desde)} nivel={nivel} prioridad={prioridad && i === 0} />)}</div>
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
