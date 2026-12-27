'use client';
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';

/**
 * Una hoja que sube desde abajo, sobre la pantalla. Es un <dialog> de verdad: el foco queda adentro, Escape la
 * cierra y al cerrarse el foco vuelve a donde estaba. Se dibuja solo mientras está abierta.
 */
export function Hoja({ titulo, alCerrar, completa, arriba, children }: { titulo: string; alCerrar: () => void; completa?: boolean; /** Junto al botón de cerrar. */ arriba?: ReactNode; children: ReactNode }) {
  const caja = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const d = caja.current;
    d?.showModal();
    return () => d?.close();
  }, []);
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
