// El armazón de una pantalla: de dónde se vuelve, qué es y su contenido. Sirve en el servidor y en el navegador.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Listo } from './marco/Listo';

export interface PantallaProps {
  titulo: ReactNode;
  bajada?: ReactNode;
  /** A dónde vuelve. Las cuatro pantallas de la barra no tienen. */
  volver?: { texto: string; ruta: string };
  /** Arriba a la derecha: «Guardado», un enlace. */
  arriba?: ReactNode;
  /** Al lado del título: la acción de la pantalla. */
  alLado?: ReactNode;
  ancho?: boolean;
  children: ReactNode;
}
export function Pantalla({ titulo, bajada, volver, arriba, alLado, ancho, children }: PantallaProps) {
  return (
    <main className={`contenido${ancho ? ' ancho' : ''}`} id="contenido">
      {volver && (
        <div className="cabecera">
          <Link className="volver" href={volver.ruta}>{volver.texto}</Link>
          {arriba}
        </div>
      )}
      <div className={`titulo${volver ? '' : ' raiz'}`}>
        <div>
          <h1>{titulo}</h1>
          {bajada && <div className="chico suave parrafo">{bajada}</div>}
        </div>
        {alLado}
      </div>
      {children}
      <Listo />
    </main>
  );
}
