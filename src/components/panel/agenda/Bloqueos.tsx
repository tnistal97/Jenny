'use client';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { avisar, avisarConDeshacer } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Boton, Falla } from '../piezas';

export function BloquearDias({ desde }: { desde: string }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [v, setV] = useState({ date: desde, until: '', reason: '' });
  const { ocupado, falla, enviar } = useEnvio();
  async function bloquear(e: FormEvent) {
    e.preventDefault();
    const r = await enviar(() => accion('agenda.bloquear', { date: v.date, until: v.until || null, reason: v.reason || null }));
    if (r?.ok) { setAbierta(false); avisar('Anotado como no disponible.'); router.refresh(); }
  }
  return (
    <>
      <Boton onClick={() => { setV({ date: desde, until: '', reason: '' }); setAbierta(true); }}>Marcar días sin lugar</Boton>
      {abierta && (
        <Hoja titulo="Días sin lugar" alCerrar={() => setAbierta(false)}>
          <form method="post" onSubmit={bloquear}>
            <div className="dos">
              <Texto rotulo="Desde" type="date" required valor={v.date} alCambiar={(date) => setV((a) => ({ ...a, date }))} problema={falla?.fields?.date} />
              <Texto rotulo="Hasta (opcional)" type="date" min={v.date} valor={v.until} alCambiar={(until) => setV((a) => ({ ...a, until }))} problema={falla?.fields?.until} />
            </div>
            <Texto rotulo="Motivo (opcional)" valor={v.reason} letras={160} alCambiar={(reason) => setV((a) => ({ ...a, reason }))} problema={falla?.fields?.reason} ayuda="Solo lo ves vos." enterKeyHint="done" />
            {!falla?.fields && <Falla falla={falla} />}
            <Boton type="submit" principal entero ocupado={ocupado}>Marcar</Boton>
          </form>
        </Hoja>
      )}
    </>
  );
}

export function SacarBloqueo({ id, fecha, hasta, motivo }: { id: string; fecha: string; hasta: string; motivo: string | null }) {
  const router = useRouter();
  const { ocupado, enviar } = useEnvio();
  return (
    <button type="button" className="texto-boton" disabled={ocupado} onClick={async () => {
      const r = await enviar(() => accion('agenda.desbloquear', { id }));
      if (!r?.ok) { if (r) avisar(r.message); return; }
      router.refresh();
      avisarConDeshacer('Volvió a quedar libre.', () => void accion('agenda.bloquear', { date: fecha, until: hasta, reason: motivo }).then((x) => { if (!x.ok) avisar(x.message); router.refresh(); }));
    }}>Sacar</button>
  );
}
