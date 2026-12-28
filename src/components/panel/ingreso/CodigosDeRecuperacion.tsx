'use client';
import { useState } from 'react';
import { Boton, copiar } from '../piezas';

/** Los ocho códigos, por única vez: para guardarlos en Notas, en Archivos o donde ella quiera. */
export function CodigosDeRecuperacion({ codigos }: { codigos: string[] }) {
  const [dicho, setDicho] = useState('');
  const texto = `Códigos de recuperación del panel de Jenny Rojas.\nCada uno sirve una sola vez.\n\n${codigos.join('\n')}\n`;
  async function guardar() {
    if (navigator.share) {
      // Si cierra la hoja de compartir sin elegir, no pasó nada malo.
      try { await navigator.share({ title: 'Códigos de recuperación', text: texto }); setDicho('Listo.'); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain' }));
    Object.assign(document.createElement('a'), { href: url, download: 'codigos-de-recuperacion.txt' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setDicho('Se descargaron en un archivo.');
  }
  return (
    <div className="grupo">
      <ol className="codigos">{codigos.map((c) => <li key={c} className="copiable">{c}</li>)}</ol>
      <div className="junto">
        <Boton onClick={guardar}>Guardar</Boton>
        <Boton onClick={async () => setDicho((await copiar(texto)) ? 'Copiados. Pegalos en una nota bloqueada.' : 'No se pudieron copiar. Seleccionalos con el dedo.')}>Copiar</Boton>
        <span role="status" className="chico suave">{dicho}</span>
      </div>
    </div>
  );
}
