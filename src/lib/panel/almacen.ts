// Un valor compartido entre componentes que no están uno dentro del otro (avisos, subidas, conexión).
// Vive en el navegador; en el servidor siempre vale lo inicial.
import { useSyncExternalStore } from 'react';

export interface Almacen<T> { leer(): T; inicial(): T; poner(cambio: T | ((antes: T) => T)): void; suscribir(avisar: () => void): () => void }

export function crearAlmacen<T>(inicial: T): Almacen<T> {
  let valor = inicial;
  const oyentes = new Set<() => void>();
  return {
    leer: () => valor,
    inicial: () => inicial,
    poner(cambio) {
      const nuevo = typeof cambio === 'function' ? (cambio as (antes: T) => T)(valor) : cambio;
      if (Object.is(nuevo, valor)) return;
      valor = nuevo;
      for (const avisar of oyentes) avisar();
    },
    suscribir(avisar) {
      oyentes.add(avisar);
      return () => { oyentes.delete(avisar); };
    },
  };
}

export const useAlmacen = <T>(almacen: Almacen<T>): T => useSyncExternalStore(almacen.suscribir, almacen.leer, almacen.inicial);
