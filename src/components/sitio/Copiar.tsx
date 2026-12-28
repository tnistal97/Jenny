'use client';
import { useState } from 'react';

export function Copiar({ texto, children = 'Copiar el mensaje' }: { texto: string; children?: string }) {
  const [estado, setEstado] = useState('');
  return (
    <span className="copiar">
      <button type="button" className="enlace" onClick={async () => {
        try { await navigator.clipboard.writeText(texto); setEstado('Copiado.'); } catch { setEstado('No se pudo copiar. Mantené apretado el texto para seleccionarlo.'); }
      }}>{children}</button>
      <span role="status">{estado}</span>
    </span>
  );
}
