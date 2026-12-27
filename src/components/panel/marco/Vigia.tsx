'use client';
// Lo que el panel cuida en todas las pantallas: que haya conexión, que la sesión siga abierta, que al volver se
// vea lo último y que las fotos a medio subir sigan su camino.
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { useAlmacen } from '@/lib/panel/almacen';
import { avisar } from '@/lib/panel/avisos';
import { salirAIngresar, sesionCerrada } from '@/lib/panel/cliente';
import { retomar } from '@/lib/panel/subidas';

const escucharRed = (avisarCambio: () => void) => {
  addEventListener('online', avisarCambio);
  addEventListener('offline', avisarCambio);
  return () => { removeEventListener('online', avisarCambio); removeEventListener('offline', avisarCambio); };
};
let volvio = false;

export function Vigia() {
  const router = useRouter();
  const ruta = usePathname();
  const conectado = useSyncExternalStore(escucharRed, () => navigator.onLine, () => true);
  const cerrada = useAlmacen(sesionCerrada);

  // El navegador guarda las pantallas para volver rápido. Al volver, se piden de nuevo por si algo cambió.
  useEffect(() => {
    const atras = () => { volvio = true; };
    addEventListener('popstate', atras);
    return () => removeEventListener('popstate', atras);
  }, []);
  useEffect(() => { if (volvio) { volvio = false; router.refresh(); } }, [ruta, router]);

  // Jenny deja el panel abierto durante días: si vuelve después de un rato, se actualiza.
  useEffect(() => {
    let desde = 0;
    const cambio = () => {
      if (document.visibilityState === 'hidden') desde = Date.now();
      else if (desde && Date.now() - desde > 60_000) router.refresh();
    };
    document.addEventListener('visibilitychange', cambio);
    return () => document.removeEventListener('visibilitychange', cambio);
  }, [router]);

  useEffect(() => { void retomar(); }, []);

  // Un aviso tocado con el panel abierto cambia de pantalla sin recargar.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const recibir = (e: MessageEvent<{ ir?: string }>) => { if (e.data?.ir?.startsWith('/panel/')) router.push(e.data.ir); };
    navigator.serviceWorker.addEventListener('message', recibir);
    return () => navigator.serviceWorker.removeEventListener('message', recibir);
  }, [router]);

  // Sin conexión, cambiar de pantalla mostraría el error del navegador y se perdería el lugar.
  useEffect(() => {
    if (conectado) return;
    const frenar = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.('a[href^="/"]')) return;
      e.preventDefault();
      e.stopPropagation();
      avisar('No hay conexión. Esperá a que vuelva para cambiar de pantalla.');
    };
    document.addEventListener('click', frenar, true);
    return () => document.removeEventListener('click', frenar, true);
  }, [conectado]);

  return (
    <div role="status">
      {cerrada
        ? <p className="franja">Se cerró tu sesión. Lo que escribiste quedó en este celular. <button type="button" onClick={salirAIngresar}>Volver a entrar</button></p>
        : !conectado && <p className="franja">Sin conexión. Lo que escribas se guarda cuando vuelva.</p>}
    </div>
  );
}
