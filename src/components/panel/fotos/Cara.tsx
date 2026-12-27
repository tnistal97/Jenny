'use client';
// Dónde está la cara y cuánto ocupa. El sitio recorta cada foto a su alrededor, con las mismas cuentas que se usan acá
// abajo para mostrar cómo queda.
import type { CSSProperties } from 'react';
import { UNMARKED_FACE } from '@/domain/sitio';
import { cara, plano, rasgo, type Ventana } from '@/lib/encuadre';
import { comoSitio, type Foto, type MarcaDeCara } from '@/lib/panel/fotos';

const ENTERA = { x: 0, y: 0, width: 1, height: 1 };
const entre = (n: number) => Math.min(1, Math.max(0, n));
/** La cara mide entre un veinticincoavo de la foto y la foto entera. */
const MINIMO = 4;

/** Tocar la nariz y agrandar el círculo. Con teclado o lector de pantalla, los deslizadores hacen lo mismo. */
export function Cara({ foto, marca, alCambiar }: { foto: Foto; marca: MarcaDeCara; alCambiar: (m: MarcaDeCara) => void }) {
  const entera = foto.views.find((v) => v.id === 'completa');
  if (!entera) return null;
  // La foto entera puede estar recortada para dejar afuera una marca: la cara se guarda siempre sobre la original.
  const c = entera.crop ?? ENTERA;
  const ancho = marca.faceWidth ?? UNMARKED_FACE;
  const [x, y, w] = [(marca.focalX / 100 - c.x) / c.width, (marca.focalY / 100 - c.y) / c.height, ancho / c.width];
  const poner = (p: { x?: number; y?: number; w?: number }) => alCambiar({
    focalX: Math.round(entre(c.x + entre(p.x ?? x) * c.width) * 100), focalY: Math.round(entre(c.y + entre(p.y ?? y) * c.height) * 100),
    faceWidth: Math.round(Math.min(1, (p.w ?? w) * c.width) * 1000) / 1000,
  });
  return (
    <div className="grupo cara-de-la-foto">
      <p className="parrafo">Tocá la nariz y agrandá el círculo hasta las dos mejillas. El sitio recorta la foto a su alrededor.</p>
      <div className="tocar" style={{ '--r': entera.width / entera.height } as CSSProperties}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); poner({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }); }}>
        <img src={entera.src} alt={entera.alt || 'La foto entera'} />
        <span className="marca-punto marca-cara" data-sin-marcar={marca.faceWidth === null || undefined} style={{ '--x': `${x * 100}%`, '--y': `${y * 100}%`, '--w': `${w * 100}%` } as CSSProperties} />
      </div>
      <label className="deslizador"><span>Tamaño del círculo</span><input type="range" min={MINIMO} max={100} value={Math.round(w * 100)} onChange={(e) => poner({ w: Number(e.target.value) / 100 })} /></label>
      <details className="ajuste-fino">
        <summary>Mover el círculo sin tocar la foto</summary>
        <div className="dos">
          <label className="deslizador"><span>De izquierda a derecha</span><input type="range" min={0} max={100} value={Math.round(x * 100)} onChange={(e) => poner({ x: Number(e.target.value) / 100 })} /></label>
          <label className="deslizador"><span>De arriba abajo</span><input type="range" min={0} max={100} value={Math.round(y * 100)} onChange={(e) => poner({ y: Number(e.target.value) / 100 })} /></label>
        </div>
      </details>
      <AsiQueda foto={foto} marca={marca} />
      <p className="chico suave">Si en la foto no hay una cara, marcá lo más importante.</p>
    </div>
  );
}

/** Los recortes que hace el sitio, con las cuentas del sitio: si algo sale mal acá, sale mal allá. */
function AsiQueda({ foto, marca }: { foto: Foto; marca: MarcaDeCara }) {
  const s = comoSitio(foto, marca);
  const solo = { notes: [], cover: { photo: s, horizontal: 'completa', vertical: 'completa' } };
  const filas: Ventana[][] = [[plano(s, 1.5), cara(s, 0.8, 340, 1.7)], [rasgo(solo, 'ojos', 1.25, 340), rasgo(solo, 'labios', 1.25, 340)]];
  return (
    <figure className="asi-queda">
      <figcaption>Así la recorta el sitio</figcaption>
      {filas.map((fila, i) => <div key={i}>{fila.map((v, n) => <Muestra key={n} foto={foto} v={v} />)}</div>)}
    </figure>
  );
}
const pc = (n: number) => `${(n * 100).toFixed(2)}%`;
function Muestra({ foto, v }: { foto: Foto; v: Ventana }) {
  return <span className="muestra" style={{ '--f': v.forma, '--e': pc(v.escala), '--x': pc(v.x), '--y': pc(v.y) } as CSSProperties}><img src={foto.views.find((x) => x.id === v.vista)!.src} alt="" /></span>;
}
