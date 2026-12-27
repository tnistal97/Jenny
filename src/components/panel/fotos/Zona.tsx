'use client';
import { type CSSProperties, type PointerEvent, useRef } from 'react';

export interface Recorte { x: number; y: number; width: number; height: number }
const MINIMO = 0.05;
const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const redondear = (r: Recorte): Recorte => ({ x: Math.round(r.x * 1000) / 1000, y: Math.round(r.y * 1000) / 1000, width: Math.round(r.width * 1000) / 1000, height: Math.round(r.height * 1000) / 1000 });

interface Props { src: string; ancho: number; alto: number; alt: string; zona: Recorte; alCambiar: (z: Recorte) => void }
/**
 * Elegir una zona de la foto: se dibuja arrastrando, se corre desde el medio y se ajusta desde las esquinas.
 * Los deslizadores hacen lo mismo sin arrastrar.
 */
export function Zona({ src, ancho, alto, alt, zona, alCambiar }: Props) {
  const gesto = useRef<{ dedo: number; modo: 'nueva' | 'correr' | 'esquina'; desde: { x: number; y: number }; inicial: Recorte } | null>(null);
  const punto = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: entre((e.clientX - r.left) / r.width, 0, 1), y: entre((e.clientY - r.top) / r.height, 0, 1), margen: { x: 26 / r.width, y: 26 / r.height } }; };

  function apoyar(e: PointerEvent<HTMLDivElement>) {
    if (gesto.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = punto(e);
    const [izq, der, arr, aba] = [zona.x, zona.x + zona.width, zona.y, zona.y + zona.height];
    const cercaX = Math.abs(p.x - izq) < p.margen.x ? izq : Math.abs(p.x - der) < p.margen.x ? der : null;
    const cercaY = Math.abs(p.y - arr) < p.margen.y ? arr : Math.abs(p.y - aba) < p.margen.y ? aba : null;
    if (cercaX !== null && cercaY !== null) {
      // Desde una esquina, la opuesta queda quieta.
      gesto.current = { dedo: e.pointerId, modo: 'esquina', desde: { x: cercaX === izq ? der : izq, y: cercaY === arr ? aba : arr }, inicial: zona };
    } else if (p.x > izq && p.x < der && p.y > arr && p.y < aba) gesto.current = { dedo: e.pointerId, modo: 'correr', desde: p, inicial: zona };
    else gesto.current = { dedo: e.pointerId, modo: 'nueva', desde: p, inicial: zona };
  }
  function mover(e: PointerEvent<HTMLDivElement>) {
    const g = gesto.current;
    if (g?.dedo !== e.pointerId) return;
    const p = punto(e);
    if (g.modo === 'correr') {
      alCambiar(redondear({ ...g.inicial, x: entre(g.inicial.x + p.x - g.desde.x, 0, 1 - g.inicial.width), y: entre(g.inicial.y + p.y - g.desde.y, 0, 1 - g.inicial.height) }));
      return;
    }
    const [x, y] = [Math.min(p.x, g.desde.x), Math.min(p.y, g.desde.y)];
    const [width, height] = [Math.abs(p.x - g.desde.x), Math.abs(p.y - g.desde.y)];
    if (width >= MINIMO && height >= MINIMO) alCambiar(redondear({ x, y, width, height }));
  }
  const soltar = () => { gesto.current = null; };
  const ajustar = (c: Partial<Recorte>) => {
    const z = { ...zona, ...c };
    const width = entre(z.width, MINIMO, 1); const height = entre(z.height, MINIMO, 1);
    alCambiar(redondear({ width, height, x: entre(z.x, 0, 1 - width), y: entre(z.y, 0, 1 - height) }));
  };
  const deslizador = (texto: string, valor: number, cambio: (v: number) => Partial<Recorte>, min = 0) => (
    <label className="deslizador"><span>{texto}</span><input type="range" min={min} max={100} value={Math.round(valor * 100)} onChange={(e) => ajustar(cambio(Number(e.target.value) / 100))} /></label>
  );
  return (
    <div className="grupo">
      <div className="tocar zona" style={{ aspectRatio: `${ancho} / ${alto}`, '--x': zona.x, '--y': zona.y, '--w': zona.width, '--h': zona.height } as CSSProperties}
        onPointerDown={apoyar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
        <img src={src} alt={alt} draggable={false} />
        <span className="ventana" />
      </div>
      <details className="ajuste-fino">
        <summary>Ajustar sin arrastrar</summary>
        <div className="dos">
          {deslizador('Desde la izquierda', zona.x, (x) => ({ x }))}
          {deslizador('Desde arriba', zona.y, (y) => ({ y }))}
          {deslizador('Ancho', zona.width, (width) => ({ width }), 5)}
          {deslizador('Alto', zona.height, (height) => ({ height }), 5)}
        </div>
      </details>
    </div>
  );
}
