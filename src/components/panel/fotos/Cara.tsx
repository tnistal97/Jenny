'use client';
// El punto que nunca queda afuera: el sitio recorta cada foto a su alrededor, y abajo se ve cómo queda.
import type { CSSProperties } from 'react';
import { UNMARKED_FACE } from '@/domain/sitio';
import type { Foto, MarcaDeCara } from '@/lib/panel/fotos';

const ENTERA = { x: 0, y: 0, width: 1, height: 1 };
const entre = (n: number) => Math.min(1, Math.max(0, n));
/** Las tres formas del sitio: la pieza grande de Inicio, las tarjetas y la cuadrícula de «Más trabajos». */
const FORMAS = [[4 / 3], [0.8, 1]];

/** Tocar la cara. Con teclado o lector de pantalla, los deslizadores hacen lo mismo. */
export function Cara({ foto, marca, alCambiar }: { foto: Foto; marca: MarcaDeCara; alCambiar: (m: MarcaDeCara) => void }) {
  const entera = foto.views.find((v) => v.id === 'completa');
  if (!entera) return null;
  // La foto entera puede estar recortada para dejar afuera una marca: el punto se guarda siempre sobre la original.
  const c = entera.crop ?? ENTERA;
  const [x, y] = [(marca.focalX / 100 - c.x) / c.width, (marca.focalY / 100 - c.y) / c.height];
  const poner = (p: { x?: number; y?: number }) => alCambiar({
    focalX: Math.round(entre(c.x + entre(p.x ?? x) * c.width) * 100), focalY: Math.round(entre(c.y + entre(p.y ?? y) * c.height) * 100),
    // Que tenga un ancho es lo que dice que alguien ya la marcó.
    faceWidth: marca.faceWidth ?? UNMARKED_FACE,
  });
  return (
    <div className="grupo cara-de-la-foto">
      <p className="parrafo">Tocá la cara. El sitio recorta la foto a su alrededor.</p>
      <div className="tocar" style={{ '--r': entera.width / entera.height } as CSSProperties}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); poner({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }); }}>
        <img src={entera.src} alt={entera.alt || 'La foto entera'} />
        <span className="marca-punto" data-sin-marcar={marca.faceWidth === null || undefined} style={{ '--x': `${x * 100}%`, '--y': `${y * 100}%` } as CSSProperties} />
      </div>
      <details className="ajuste-fino">
        <summary>Mover el punto sin tocar la foto</summary>
        <div className="dos">
          <label className="deslizador"><span>De izquierda a derecha</span><input type="range" min={0} max={100} value={Math.round(x * 100)} onChange={(e) => poner({ x: Number(e.target.value) / 100 })} /></label>
          <label className="deslizador"><span>De arriba abajo</span><input type="range" min={0} max={100} value={Math.round(y * 100)} onChange={(e) => poner({ y: Number(e.target.value) / 100 })} /></label>
        </div>
      </details>
      {/* La misma regla que usa el sitio, con la misma foto y el mismo punto: ver Foto.tsx. */}
      <figure className="asi-queda">
        <figcaption>Así la recorta el sitio</figcaption>
        {FORMAS.map((fila, i) => <div key={i}>{fila.map((f) => <span key={f} className="muestra" style={{ '--f': f } as CSSProperties}><img src={entera.src} alt="" style={{ objectPosition: `${marca.focalX}% ${marca.focalY}%` }} /></span>)}</div>)}
      </figure>
      <p className="chico suave">Si en la foto no hay una cara, marcá lo más importante.</p>
    </div>
  );
}
