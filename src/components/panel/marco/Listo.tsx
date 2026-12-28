'use client';
import { useEffect } from 'react';

/**
 * Marca cuándo la pantalla ya responde. Con poca señal se dibuja antes de estar lista, y lo que se escribiera en ese
 * momento se mezclaría con lo guardado: hasta entonces, los campos no toman el toque (estilos/base.css). Va adentro
 * del contenido, porque el marco responde antes que lo de adentro.
 */
export function Listo() {
  useEffect(() => { document.documentElement.dataset.listo = ''; }, []);
  return null;
}
