// Fotos enteras en filas. Cada una crece según su proporción, así que la fila se justifica sola y todas quedan del mismo alto.
// Sirve igual con una foto que con treinta. En el celular, cada fila se parte en otras más cortas, de borde a borde.
import type { CSSProperties } from 'react';
import type { SiteImage } from '@/domain/sitio';
import { enFilas } from '@/lib/cartel';
import { encuadre } from '@/lib/encuadre';
import { cifra } from '@/lib/letra';
import { Cuadro } from './Cuadro';
import { FotoVisor } from './Foto';

/** Desde qué parte de la más ancha una fila todavía empareja con las otras. Más que el ancho de una pantalla grande, no cuenta. */
const PAREJA = 0.6, PANTALLA = 1840;
export function Tira({ fotos, serie, titulo, credito }: { fotos: readonly SiteImage[]; serie: string; titulo: string; credito: string }) {
  const suyas = new Map(fotos.map((f) => [encuadre(f.photo, f.view), f]));
  const filas = enFilas([...suyas.keys()]);
  if (filas.length === 0) return null;
  // Todas las filas miden lo mismo de ancho: lo que da la más angosta. Una que da mucho menos, como una sola foto parada, va
  // centrada en su medida y no achica a las demás.
  const da = (f: (typeof filas)[number]) => Math.min(PANTALLA, f.suma * f.tope);
  const parejas = filas.filter((f) => da(f) >= Math.max(...filas.map(da)) * PAREJA);
  const medida = (f: (typeof filas)[number]) => {
    const con = parejas.includes(f) ? parejas : [f];
    return { '--suma': Math.min(...con.map((x) => x.suma)), '--ancho': `${Math.floor(Math.min(...con.map(da)))}px` } as CSSProperties;
  };
  return (
    <div className="tira">
      {filas.map((fila, i) => (
        <div className="fila-tira" key={i} style={medida(fila)}>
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
