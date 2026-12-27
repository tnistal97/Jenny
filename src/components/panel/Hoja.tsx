'use client';
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef } from 'react';

// ── Atrás cierra la hoja de más arriba, en vez de irse de la pantalla ──
// Cada hoja suma un paso al historial, con la misma dirección. El resto del panel no se entera: no hay nada que cargar.
const abiertas: Array<{ marca: string; cerrar: () => void }> = [];
let saliendo: { marca: string; reloj: ReturnType<typeof setTimeout> } | null = null;
const enElHistorial = () => (history.state as { hoja?: string } | null)?.hoja;
const callar = (e: Event) => e.stopImmediatePropagation();
function alVolver(e: PopStateEvent) {
  const cima = abiertas.at(-1);
  if (!cima) return;
  callar(e);
  cima.cerrar();
  // Si no se cerró, porque está en el medio de algo, el próximo Atrás tiene que volver a encontrarla.
  setTimeout(() => { if (abiertas.includes(cima)) history.pushState({ ...history.state, hoja: cima.marca }, ''); }, 60);
}
function useAtras(cerrar: () => void) {
  const marca = useId();
  const actual = useRef(cerrar);
  useEffect(() => { actual.current = cerrar; });
  useEffect(() => {
    // Una hoja que reemplaza a otra ocupa su mismo paso.
    const sigue = saliendo && enElHistorial() === saliendo.marca;
    if (sigue) { clearTimeout(saliendo!.reloj); saliendo = null; }
    history[sigue ? 'replaceState' : 'pushState']({ ...history.state, hoja: marca }, '');
    const esta = { marca, cerrar: () => actual.current() };
    if (abiertas.push(esta) === 1) addEventListener('popstate', alVolver, { capture: true });
    return () => {
      abiertas.splice(abiertas.indexOf(esta), 1);
      if (abiertas.length === 0) removeEventListener('popstate', alVolver, { capture: true });
      saliendo = { marca, reloj: setTimeout(() => {
        saliendo = null;
        // Se cerró con un botón: se gasta el paso que había sumado. Si ya se fue a otra pantalla, no hay nada que deshacer.
        if (enElHistorial() !== marca) return;
        addEventListener('popstate', callar, { capture: true, once: true });
        setTimeout(() => removeEventListener('popstate', callar, { capture: true }), 500);
        history.back();
      }) };
    };
  }, [marca]);
}

/**
 * Una hoja que sube desde abajo, sobre la pantalla. Es un <dialog> de verdad: el foco queda adentro, Escape y Atrás la
 * cierran, y al cerrarse el foco vuelve a donde estaba. Se dibuja solo mientras está abierta.
 */
export function Hoja({ titulo, alCerrar, completa, arriba, children }: { titulo: string; alCerrar: () => void; completa?: boolean; /** Junto al botón de cerrar. */ arriba?: ReactNode; children: ReactNode }) {
  const caja = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const d = caja.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  useAtras(alCerrar);
  return (
    <dialog ref={caja} className={`hoja${completa ? ' completa' : ''}`} aria-labelledby={id}
      // Cerrar la Fototeca sin elegir también avisa «cancel», desde el campo: eso no cierra la hoja.
      onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); alCerrar(); }}
      onClick={(e) => { if (e.target === e.currentTarget) alCerrar(); }}>
      <header>
        <h2 id={id}>{titulo}</h2>
        <div className="junto">{arriba}<button type="button" className="texto-boton" onClick={alCerrar}>Cerrar</button></div>
      </header>
      <div className="cuerpo-hoja">{children}</div>
    </dialog>
  );
}
