'use client';
// Mandar un trabajo. En el celular abre las opciones del teléfono; si no las hay, copia el enlace. El enlace de WhatsApp
// anda siempre, también sin JavaScript, y no necesita el número de Jenny.
import { useState, useSyncExternalStore } from 'react';

/** El menú de compartir del teléfono. En una computadora, copiar es más directo. */
const conMenu = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;
const quieto = () => () => {};

export function Compartir({ titulo, url }: { titulo: string; url: string }) {
  const [estado, setEstado] = useState('');
  const menu = useSyncExternalStore(quieto, conMenu, () => false);
  const mandar = async () => {
    try {
      if (menu) { await navigator.share({ title: titulo, url }); return; }
      await navigator.clipboard.writeText(url);
      setEstado('Enlace copiado.');
    } catch (e) { if ((e as Error).name !== 'AbortError') setEstado(url); }
  };
  return (
    <p className="compartir">
      <a className="enlace" href={`https://wa.me/?text=${encodeURIComponent(`${titulo}, maquillaje de Jenny Rojas: ${url}`)}`}>Mandar este trabajo por WhatsApp</a>
      <button type="button" className="enlace" onClick={mandar}>{menu ? 'Compartir el enlace' : 'Copiar el enlace'}</button>
      <span role="status">{estado}</span>
    </p>
  );
}
