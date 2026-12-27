'use client';
import type { CSSProperties } from 'react';

interface Props { src: string; ancho: number; alto: number; alt: string; /** De 0 a 1. */ x: number; y: number; alCambiar: (p: { x: number; y: number }) => void; que: string }
/** Tocar la foto para marcar un punto. Con teclado o lector de pantalla, los dos deslizadores hacen lo mismo. */
export function Punto({ src, ancho, alto, alt, x, y, alCambiar, que }: Props) {
  const redondo = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;
  return (
    <div className="grupo">
      <div className="tocar" style={{ '--r': ancho / alto } as CSSProperties}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); alCambiar({ x: redondo((e.clientX - r.left) / r.width), y: redondo((e.clientY - r.top) / r.height) }); }}>
        <img src={src} alt={alt} />
        <span className="marca-punto" style={{ '--x': `${x * 100}%`, '--y': `${y * 100}%` } as CSSProperties} />
      </div>
      <details className="ajuste-fino">
        <summary>Ajustar sin tocar la foto</summary>
        <div className="dos">
          <label className="deslizador"><span>{que}, de izquierda a derecha</span><input type="range" min={0} max={100} value={Math.round(x * 100)} onChange={(e) => alCambiar({ x: Number(e.target.value) / 100, y })} /></label>
          <label className="deslizador"><span>{que}, de arriba abajo</span><input type="range" min={0} max={100} value={Math.round(y * 100)} onChange={(e) => alCambiar({ x, y: Number(e.target.value) / 100 })} /></label>
        </div>
      </details>
    </div>
  );
}
