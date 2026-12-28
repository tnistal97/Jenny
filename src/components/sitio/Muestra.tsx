// En Producciones, mostrar antes de pedir: unos pocos trabajos en una tira, cada uno con su nombre y su ficha. Para quién fue
// aparece cuando ese crédito está verificado. Con un solo trabajo no va: ya está en la foto de arriba.
import type { CSSProperties } from 'react';
import { disclaimerOf, type SiteProject } from '@/domain/sitio';
import { cara } from '@/lib/encuadre';
import { paraQuien } from './Colaboraciones';
import { Plancha } from './Plancha';

const CUANTOS = 4;
/** Cuantos menos son, más apaisadas van: la tira mide siempre más o menos lo mismo de alto. Al lado, el ancho al que se ven nítidas. */
const FORMA: Record<number, [number, number]> = { 2: [1.5, 900], 3: [1, 600], 4: [0.8, 450] };
/** Todas a la misma distancia, en anchos de cara: entra el pelo y se ve el maquillaje. La que repite foto, más de cerca. */
const LEJOS = 3, CERCA = 2;

/** Primero los que Jenny marcó para producciones. El de la foto de arriba solo entra si no hay otros dos. */
export function elegirMuestra(trabajos: readonly SiteProject[], arriba?: SiteProject): SiteProject[] {
  const otros = trabajos.filter((t) => t !== arriba);
  const lista = otros.length > 1 ? otros : trabajos;
  return lista.length > 1 ? [...lista].sort((a, b) => Number(b.audience === 'produccion') - Number(a.audience === 'produccion')).slice(0, CUANTOS) : [];
}

/** «Piel satinada»: el peinado es de otra persona. Seguido de los dos puntos, el artículo va en minúscula. */
const aclaracion = (t: SiteProject) => `«${t.title}»: ${disclaimerOf(t)!.replace(/^(El|La|Los|Las|Un|Una) /, (x) => x.toLowerCase())}`;

export function Muestra({ trabajos, arriba }: { trabajos: readonly SiteProject[]; /** El de la foto con la que abre la página. */ arriba?: SiteProject }) {
  const lista = elegirMuestra(trabajos, arriba);
  const n = lista.length;
  if (n === 0) return null;
  const piezas = lista.map((t, i) => {
    const foto = t.cover.photo, caras = t === arriba ? CERCA : LEJOS, quien = paraQuien(t);
    // En el celular van de a dos; si son impares, la primera ocupa todo el ancho.
    const sola = i === 0 && n % 2 === 1;
    return { t, v: cara(foto, ...FORMA[n]!, caras), celular: sola ? cara(foto, 1.5, 480, caras) : cara(foto, 0.8, 230, caras), ancha: sola, texto: quien && `Para ${quien}` };
  });
  return (
    <section className="muestra" aria-labelledby="muestra" style={{ '--tope': `${Math.min(...piezas.map((p) => p.v.tope)) * n}px` } as CSSProperties}>
      <h2 id="muestra" className="oculto">Algunos trabajos</h2>
      <Plancha piezas={piezas} enFila />
      <div className="muestra-pie">
        {trabajos.length > n + (arriba && !lista.includes(arriba) ? 1 : 0) && <p><a className="enlace" href="/portfolio/">Ver todos los trabajos</a></p>}
        {lista.filter((t) => t.disclaimer).map((t) => <p key={t.key} className="menor">{aclaracion(t)}</p>)}
      </div>
    </section>
  );
}
