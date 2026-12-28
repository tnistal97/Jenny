'use client';
// Ordenar con el dedo o con botones. Sirve para una lista y para una grilla: se arrastra desde un agarre, así
// deslizar la pantalla sigue siendo deslizar la pantalla.
import { type PointerEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const mover = <T,>(lista: readonly T[], de: number, a: number): T[] => { const l = [...lista]; const [x] = l.splice(de, 1); l.splice(a, 0, x!); return l; };
const BORDE = 90;

interface Arrastre { dedo: number; de: number; en: number; /** El orden al empezar y el de ahora. */ antes: string[]; orden: string[]; inicio: { x: number; y: number }; ultimo: { x: number; y: number }; lugares: Array<{ x: number; y: number }>; elemento: HTMLElement; cuadro: number }

export interface Orden<T> {
  items: T[];
  /** El elemento que contiene a los que se ordenan. */
  caja: (lista: HTMLUListElement | null) => void;
  /** Para el <li> de cada uno. */
  item: (id: string) => { 'data-id': string; 'data-arrastrando'?: '' };
  agarre: (id: string) => { onPointerDown: (e: PointerEvent<HTMLElement>) => void };
  /** Un lugar antes (-1) o después (1). */
  correr: (id: string, cuanto: number) => void;
  llevar: (id: string, lugar: number) => void;
}

export function useOrden<T extends { id: string }>(items: readonly T[], alOrdenar: (ids: string[], antes: string[]) => void): Orden<T> {
  const contenedor = useRef<HTMLUListElement | null>(null);
  const caja = useCallback((lista: HTMLUListElement | null) => { contenedor.current = lista; }, []);
  const [ids, setIds] = useState<string[] | null>(null);
  const [activa, setActiva] = useState<string | null>(null);
  const arrastre = useRef<Arrastre | null>(null);
  const posiciones = useRef(new Map<string, DOMRect>());

  // Mientras se arrastra manda el orden de la mano; si no, el que llega de afuera.
  const orden = ids ?? items.map((i) => i.id);
  const porId = new Map(items.map((i) => [i.id, i]));
  const ordenados = orden.flatMap((id) => porId.get(id) ?? []);

  const elementos = useCallback(() => [...(contenedor.current?.querySelectorAll<HTMLElement>(':scope > [data-id]') ?? [])], []);
  const fotografiar = useCallback(() => { posiciones.current = new Map(elementos().map((e) => [e.dataset.id!, e.getBoundingClientRect()])); }, [elementos]);

  const seguirDedo = useCallback(() => {
    const a = arrastre.current;
    if (!a) return;
    const x = a.ultimo.x + scrollX - a.inicio.x;
    const y = a.ultimo.y + scrollY - a.inicio.y;
    const [origen, lugar] = [a.lugares[a.de]!, a.lugares[a.en]!];
    a.elemento.style.transform = `translate(${origen.x + x - lugar.x}px, ${origen.y + y - lugar.y}px)`;
    return { x: origen.x + x, y: origen.y + y };
  }, []);

  // Los que se corren para hacer lugar llegan deslizándose; el que está en la mano sigue al dedo.
  useLayoutEffect(() => {
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const e of elementos()) {
      const antes = posiciones.current.get(e.dataset.id!);
      if (!antes || e === arrastre.current?.elemento || quieto) continue;
      const ahora = e.getBoundingClientRect();
      const [dx, dy] = [antes.left - ahora.left, antes.top - ahora.top];
      if (dx || dy) e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
    }
    posiciones.current.clear();
    seguirDedo();
  });

  const terminar = useCallback((guardar: boolean) => {
    const a = arrastre.current;
    if (!a) return;
    cancelAnimationFrame(a.cuadro);
    a.elemento.style.transform = '';
    arrastre.current = null;
    setActiva(null);
    setIds(null);
    if (guardar && a.de !== a.en) alOrdenar(a.orden, a.antes);
  }, [alOrdenar]);

  useEffect(() => {
    if (!activa) return;
    const acomodar = () => {
      const a = arrastre.current;
      const donde = seguirDedo();
      if (!a || !donde) return;
      let cerca = a.en;
      let menor = Infinity;
      a.lugares.forEach((l, i) => { const d = Math.hypot(l.x - donde.x, l.y - donde.y); if (d < menor) { menor = d; cerca = i; } });
      if (cerca === a.en) return;
      fotografiar();
      a.orden = mover(a.orden, a.en, cerca);
      a.en = cerca;
      setIds(a.orden);
    };
    const alMover = (e: globalThis.PointerEvent) => { const a = arrastre.current; if (a?.dedo === e.pointerId) { a.ultimo = { x: e.clientX, y: e.clientY }; acomodar(); } };
    const alSoltar = (e: globalThis.PointerEvent) => { if (arrastre.current?.dedo === e.pointerId) terminar(e.type === 'pointerup'); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') terminar(false); };
    // Cerca del borde, la pantalla acompaña.
    const rodar = () => {
      const a = arrastre.current;
      if (!a) return;
      const falta = a.ultimo.y < BORDE ? a.ultimo.y - BORDE : a.ultimo.y > innerHeight - BORDE ? a.ultimo.y - innerHeight + BORDE : 0;
      if (falta) { scrollBy(0, falta / 7); acomodar(); }
      a.cuadro = requestAnimationFrame(rodar);
    };
    if (arrastre.current) arrastre.current.cuadro = requestAnimationFrame(rodar);
    addEventListener('pointermove', alMover);
    addEventListener('pointerup', alSoltar);
    addEventListener('pointercancel', alSoltar);
    addEventListener('keydown', tecla);
    return () => {
      removeEventListener('pointermove', alMover);
      removeEventListener('pointerup', alSoltar);
      removeEventListener('pointercancel', alSoltar);
      removeEventListener('keydown', tecla);
    };
  }, [activa, fotografiar, seguirDedo, terminar]);

  const llevar = (id: string, lugar: number) => {
    const de = orden.indexOf(id);
    const a = Math.max(0, Math.min(orden.length - 1, lugar));
    if (de < 0 || de === a) return;
    fotografiar();
    alOrdenar(mover(orden, de, a), orden);
  };

  return {
    items: ordenados, caja,
    item: (id) => ({ 'data-id': id, ...(activa === id ? { 'data-arrastrando': '' as const } : {}) }),
    agarre: (id) => ({
      onPointerDown(e) {
        if (e.button !== 0 || arrastre.current) return;
        const lista = elementos();
        const elemento = lista.find((x) => x.dataset.id === id);
        if (!elemento) return;
        e.preventDefault();
        const de = lista.indexOf(elemento);
        const antes = lista.map((x) => x.dataset.id!);
        arrastre.current = {
          antes, orden: antes, dedo: e.pointerId, de, en: de, elemento, cuadro: 0, ultimo: { x: e.clientX, y: e.clientY }, inicio: { x: e.clientX + scrollX, y: e.clientY + scrollY },
          lugares: lista.map((x) => { const r = x.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY }; }),
        };
        setIds(antes);
        setActiva(id);
      },
    }),
    correr: (id, cuanto) => llevar(id, orden.indexOf(id) + cuanto),
    llevar,
  };
}

/** Seis puntos: el lugar para tomarlo con el pulgar. No recibe foco: con teclado están los botones. */
export function Agarre({ children, ...resto }: { children?: ReactNode; onPointerDown: (e: PointerEvent<HTMLElement>) => void }) {
  return <span className="agarre" aria-hidden="true" {...resto}>{children}</span>;
}
