// Las fotos que faltan subir, guardadas en el celular: si el iPhone cierra el panel en el medio, al volver sigue.
export interface Guardada { clave: string; destino: string; nombre: string; orden: number; archivo: Blob | null; foto: string | null; puesta: boolean }

let base: Promise<IDBDatabase | null> | undefined;
const abrir = () => (base ??= new Promise((listo) => {
  try {
    const p = indexedDB.open('panel-fotos', 1);
    p.onupgradeneeded = () => { p.result.createObjectStore('cola', { keyPath: 'clave' }); };
    p.onsuccess = () => listo(p.result);
    p.onerror = p.onblocked = () => listo(null);
  } catch { listo(null); }
}));

async function hacer<T>(modo: IDBTransactionMode, pedido: (cola: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await abrir();
  if (!db) return null;
  return new Promise((listo) => {
    try {
      const p = pedido(db.transaction('cola', modo).objectStore('cola'));
      p.onsuccess = () => listo(p.result);
      p.onerror = () => listo(null);
    } catch { listo(null); }
  });
}
// Si no hay lugar o el navegador no deja, la subida sigue igual: solo no se retoma después de cerrar.
export const guardar = (g: Guardada) => hacer('readwrite', (c) => c.put(g));
export const borrar = (clave: string) => hacer('readwrite', (c) => c.delete(clave));
export const vaciar = () => hacer('readwrite', (c) => c.clear());
export const leerTodas = async (): Promise<Guardada[]> => ((await hacer('readonly', (c) => c.getAll() as IDBRequest<Guardada[]>)) ?? []).sort((a, b) => a.orden - b.orden);
