// Cada palabra del texto se une con el trabajo del que habla, y abajo se ve de cerca. Se escribe [así](clave-del-trabajo).
// La oración que habla de un trabajo que no se puede mostrar se va con él; si no queda ninguno, la sección espera.
import type { CSSProperties } from 'react';
import { TRAITS } from '@/domain/estados';
import type { SiteProject } from '@/domain/sitio';
import { rasgo } from '@/lib/encuadre';
import { cifra } from '@/lib/letra';
import { nombrados, sinAusentes } from '@/lib/oraciones';
import { Cuadro } from './Cuadro';
import { Titulo } from './Letra';
import { NOMBRE } from './Vistas';

const ENLACE = /^\[([^\]]+)\]\(([a-z0-9-]+)\)$/;
export function DeCerca({ titulo, texto, trabajos }: { titulo: string; texto: string; trabajos: readonly SiteProject[] }) {
  const trabajo = (clave: string) => trabajos.find((p) => p.key === clave);
  const partes = sinAusentes(texto, (k) => !!trabajo(k)).split(/(\[[^\]]+\]\([a-z0-9-]+\))/).filter(Boolean);
  const de = (x: string) => { const m = x.match(ENLACE); return m && { palabras: m[1]!, t: trabajo(m[2]!) }; };
  const elegidos = nombrados(texto).flatMap((k) => trabajo(k) ?? []).slice(0, 4);
  if (!texto.trim() || (nombrados(texto).length > 0 && elegidos.length === 0)) return null;
  // Entre dos ocupan todo el ancho: la cámara se aleja lo justo para que sigan nítidas.
  const [forma, minimo] = elegidos.length === 2 ? [1.9, 760] : [1.5, 500];
  const vistas = elegidos.map((t) => ({ t, v: rasgo(t, t.traits[0] ?? 'ojos', forma, minimo, 1.1) }));
  return (
    <section className="de-cerca" aria-labelledby="cerca">
      <div className="encabezado">
        <Titulo nivel="h2" id="cerca" texto={titulo || 'De cerca'} />
        <p className="bajada">{partes.map((x, i) => { const d = de(x); return !d ? x : d.t ? <a key={i} className="enlace" href={d.t.path}>{d.palabras}</a> : d.palabras; })}</p>
      </div>
      {vistas.length > 1 && (
        <div className="cerca-fila" aria-hidden="true" style={{ '--n': vistas.length, '--tope': `${Math.min(...vistas.map((x) => x.v.tope)) * vistas.length}px` } as CSSProperties}>
          {vistas.map(({ t, v }) => <a key={t.key} href={t.path} tabIndex={-1} style={{ '--r': cifra(v.forma) } as CSSProperties}><Cuadro ancho={v} vw={96 / vistas.length} vwCel={vistas.length > 2 ? 60 : 50} alt="" /></a>)}
        </div>
      )}
      {trabajos.length > 1 && <p className="cerca-rasgos"><span className="nexo"><span>mirá</span> <span>solo</span></span>{TRAITS.map((r) => <a key={r} className="alta" href={`/portfolio/#${r}`}>{NOMBRE[r]}</a>)}</p>}
    </section>
  );
}
