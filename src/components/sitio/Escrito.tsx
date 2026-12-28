'use client';
// El mensaje ya armado, en la pantalla final de los dos formularios. Si es largo se corta: el botón para mandarlo tiene que
// quedar a la vista, porque quien no lo ve cree que ya lo envió.
import { useState } from 'react';

const LARGO = 320;
export function Escrito({ texto }: { texto: string }) {
  const [entero, setEntero] = useState(false);
  const cortado = !entero && texto.length > LARGO * 1.3;
  return (
    <blockquote>
      <p>{cortado ? `${texto.slice(0, LARGO).replace(/\s+\S*$/, '')}…` : texto}</p>
      {cortado && <button type="button" className="enlace" onClick={() => setEntero(true)}>Ver entero</button>}
    </blockquote>
  );
}
