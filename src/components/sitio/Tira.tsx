// Fotos enteras en filas. Cada una crece según su proporción, así que la fila se justifica sola y todas quedan del mismo alto.
// Sirve igual con una foto que con treinta. En el celular, cada fila se parte en otras más cortas, de borde a borde.
import type { CSSProperties } from 'react';
import type { SiteImage } from '@/domain/sitio';
import { enFilas } from '@/lib/cartel';
import { encuadre } from '@/lib/encuadre';
import { cifra } from '@/lib/letra';
import { Cuadro } from './Cuadro';
import { FotoVisor } from './Foto';

export function Tira({ fotos, serie, titulo, credito }: { fotos: readonly SiteImage[]; serie: string; titulo: string; credito: string }) {
  const suyas = new Map(fotos.map((f) => [encuadre(f.photo, f.view), f]));
  const filas = enFilas([...suyas.keys()]);
  if (filas.length === 0) return null;
  const estilo = { '--suma': Math.min(...filas.map((f) => f.suma)), '--ancho': `${Math.floor(Math.min(...filas.map((f) => f.suma * f.tope)))}px` } as CSSProperties;
  return (
    <div className="tira" style={estilo}>
      {filas.map((fila, i) => (
        <div className="fila-tira" key={i}>
          {fila.partes.map((parte, j) => (
            <div className="parte-tira" key={j} style={{ '--suma': parte.suma, '--tope': `${parte.tope}px` } as CSSProperties}>
              {parte.fotos.map((v) => {
                const f = suyas.get(v)!;
                return (
                  <figure key={f.photo.id + f.view} style={{ '--r': cifra(v.forma) } as CSSProperties}>
                    <FotoVisor imagen={f} serie={serie} epigrafe={f.caption || titulo} credito={credito}><Cuadro ancho={v} vw={(v.forma / fila.suma) * 100} vwCel={(v.forma / parte.suma) * 100} /></FotoVisor>
                    {f.caption && <figcaption>{f.caption}</figcaption>}
                  </figure>
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
