'use client';
import { useEffect, useId, useRef } from 'react';

interface Vista { id: string; name: string; mini: string; width: number; height: number }
/** Elegir un encuadre de una foto, viéndolo. */
export function ElegirVista({ rotulo, ayuda, vistas, valor, alCambiar }: { rotulo: string; ayuda?: string; vistas: readonly Vista[]; valor: string; alCambiar: (id: string) => void }) {
  const id = useId();
  // Si el encuadre elegido ya no existe, el sitio usa la foto entera.
  const tira = useRef<HTMLDivElement>(null);
  // Con veinte encuadres, el elegido puede quedar fuera de la vista: la tira arranca donde está.
  useEffect(() => { const t = tira.current; const e = t?.querySelector<HTMLElement>('label:has(input:checked)'); if (t && e) t.scrollLeft = e.offsetLeft - t.offsetLeft - 12; }, []);
  const actual = vistas.some((v) => v.id === valor) ? valor : 'completa';
  // Las fotos de la carga inicial traen dos recortes de cada rasgo, casi iguales y con el mismo nombre: alcanza con uno.
  const distintas = vistas.filter((v, i) => v.id === actual || (vistas.findIndex((x) => x.name === v.name) === i && !vistas.some((x) => x.id === actual && x.name === v.name)));
  return (
    <fieldset className="campo" aria-describedby={ayuda ? id : undefined}>
      <legend>{rotulo}</legend>
      <div className="vistas" ref={tira}>
        {distintas.map((v) => (
          <label key={v.id} className="vista">
            <input type="radio" name={id} checked={actual === v.id} onChange={() => alCambiar(v.id)} />
            <img src={v.mini} alt="" loading="lazy" style={{ aspectRatio: `${v.width} / ${v.height}` }} />
            <span>{v.name}</span>
          </label>
        ))}
      </div>
      {ayuda && <p className="ayuda" id={id}>{ayuda}</p>}
    </fieldset>
  );
}
