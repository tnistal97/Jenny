'use client';
// Avisos en este celular. En el iPhone existen solo con el panel agregado a la pantalla de inicio: si no lo está,
// se explica cómo, en lugar de mostrar un botón que no anda.
import { useCallback, useEffect, useState } from 'react';
import { avisar } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { fail, ok, type Result } from '@/domain/resultado';
import { Boton, Falla } from '../piezas';

type Estado = 'mirando' | 'sin_configurar' | 'falta_agregar' | 'no_puede' | 'bloqueados' | 'apagados' | 'prendidos';
const esIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const agregado = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const aBytes = (clave: string) => Uint8Array.from(atob(clave.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(clave.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const inscripcion = async () => (await navigator.serviceWorker.getRegistration('/panel/'))?.pushManager.getSubscription() ?? null;

export function AvisosDelCelular({ clave }: { clave: string | null }) {
  const [estado, setEstado] = useState<Estado>('mirando');
  const { ocupado, falla, enviar } = useEnvio();

  const mirar = useCallback(async (): Promise<Estado> => {
    if (!clave) return 'sin_configurar';
    if (esIphone() && !agregado()) return 'falta_agregar';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'no_puede';
    if (Notification.permission === 'denied') return 'bloqueados';
    return (await inscripcion().catch(() => null)) ? 'prendidos' : 'apagados';
  }, [clave]);
  useEffect(() => { let sigue = true; void mirar().then((e) => { if (sigue) setEstado(e); }); return () => { sigue = false; }; }, [mirar]);

  async function prender(): Promise<Result<undefined>> {
    if ((await Notification.requestPermission()) !== 'granted') { setEstado(await mirar()); return fail('sin_permiso', 'Para avisarte, el teléfono tiene que permitir las notificaciones.'); }
    try {
      await navigator.serviceWorker.register('/panel/avisos.js', { scope: '/panel/', updateViaCache: 'none' });
      const lista = await navigator.serviceWorker.ready;
      const s = (await lista.pushManager.getSubscription()) ?? (await lista.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave!) }));
      const { endpoint, keys } = s.toJSON();
      const r = await accion('avisos.activar', { endpoint, keys, device: esIphone() ? 'iPhone' : navigator.platform.slice(0, 80) });
      if (!r.ok) { await s.unsubscribe().catch(() => {}); return r; }
      return ok(undefined);
    } catch { return fail('avisos', 'No se pudieron activar en este teléfono. Probá de nuevo en un momento.'); }
  }
  async function apagar(): Promise<Result<undefined>> {
    const s = await inscripcion();
    if (!s) return ok(undefined);
    const r = await accion('avisos.desactivar', { endpoint: s.endpoint });
    if (r.ok) await s.unsubscribe().catch(() => {});
    return r;
  }
  const hacer = async (que: () => Promise<Result<undefined>>, texto: string) => { const r = await enviar(que); if (r?.ok) avisar(texto); setEstado(await mirar()); };

  return (
    <section className="seccion">
      <div role="status" className="grupo">
        {estado === 'mirando' && <p className="suave">Mirando este celular…</p>}
        {estado === 'sin_configurar' && <p>Todavía no están configurados. Los prende quien mantiene el sitio.</p>}
        {estado === 'no_puede' && <p>Este navegador no puede recibir avisos. Probá desde el iPhone, con el panel agregado a la pantalla de inicio.</p>}
        {estado === 'bloqueados' && <p>Los avisos están bloqueados en este teléfono. Para permitirlos: Ajustes, Notificaciones, Jenny Rojas.</p>}
        {estado === 'prendidos' && <p><b>Están prendidos en este celular.</b> Llega uno cuando entra una consulta. No dice quién escribió: la pantalla bloqueada la puede ver cualquiera.</p>}
        {estado === 'apagados' && <p>Te avisamos cuando entra una consulta, aunque el panel esté cerrado.</p>}
        {estado === 'falta_agregar' && (
          <>
            <p><b>Primero agregá el panel a la pantalla de inicio.</b> El iPhone solo deja avisar a lo que está ahí.</p>
            <ol className="pasos"><li>Abrí esta página en Safari y tocá Compartir.</li><li>Elegí «Agregar a inicio» y confirmá.</li><li>Entrá desde el ícono nuevo y volvé a esta pantalla.</li></ol>
          </>
        )}
      </div>
      <Falla falla={falla} />
      {estado === 'apagados' && <Boton principal entero ocupado={ocupado} mientras="Activando…" onClick={() => void hacer(prender, 'Avisos prendidos.')}>Prender los avisos</Boton>}
      {estado === 'prendidos' && (
        <div className="junto">
          <Boton ocupado={ocupado} onClick={() => void hacer(() => accion('avisos.probar', {}), 'Te mandamos uno de prueba.')}>Mandar uno de prueba</Boton>
          <button type="button" className="texto-boton" disabled={ocupado} onClick={() => void hacer(apagar, 'Avisos apagados en este celular.')}>Apagarlos</button>
        </div>
      )}
    </section>
  );
}
