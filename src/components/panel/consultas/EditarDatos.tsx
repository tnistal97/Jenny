'use client';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { SOURCE_LABEL, type Source, SOURCES } from '@/domain/estados';
import { avisar } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { telefonoLindo } from '@/lib/panel/consulta';
import { useEnvio } from '@/lib/panel/envio';
import { Area, Elegir, Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Boton, Falla } from '../piezas';
import type { ConsultaAbierta } from './FichaDeConsulta';

export function EditarDatos({ c, alCerrar }: { c: ConsultaAbierta; alCerrar: () => void }) {
  const router = useRouter();
  const { ocupado, falla, enviar } = useEnvio();
  const [v, setV] = useState({
    contactName: c.contactName ?? '', contactPhone: c.contactPhone ? telefonoLindo(c.contactPhone) : '', contactEmail: c.contactEmail ?? '', contactInstagram: c.contactInstagram ?? '',
    eventDate: c.eventDate ?? '', location: c.location ?? '', people: c.people ? String(c.people) : '', message: c.message ?? '', source: c.source,
  });
  const campos = falla?.fields ?? {};
  const de = (k: Exclude<keyof typeof v, 'source'>) => ({ valor: v[k], alCambiar: (x: string) => setV((a) => ({ ...a, [k]: x })), problema: campos[k] });
  async function guardar(e: FormEvent) {
    e.preventDefault();
    const r = await enviar(() => accion('consulta.guardar', { id: c.id, fields: { ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x || null])) } }));
    if (r?.ok) { alCerrar(); avisar('Datos guardados.'); router.refresh(); }
  }
  return (
    <Hoja titulo="Corregir los datos" alCerrar={alCerrar}>
      <form method="post" onSubmit={guardar}>
        <Texto rotulo="Nombre" {...de('contactName')} letras={80} autoComplete="off" autoCapitalize="words" enterKeyHint="next" />
        <div className="dos">
          <Texto rotulo="WhatsApp" type="tel" inputMode="tel" {...de('contactPhone')} autoComplete="off" />
          <Texto rotulo="Instagram" prefijo="@" {...de('contactInstagram')} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </div>
        <Texto rotulo="Email" type="email" inputMode="email" {...de('contactEmail')} autoComplete="off" autoCapitalize="none" autoCorrect="off" />
        <div className="dos">
          <Texto rotulo="Fecha" type="date" {...de('eventDate')} />
          <Texto rotulo="Personas" inputMode="numeric" {...de('people')} />
        </div>
        <Texto rotulo="Lugar" {...de('location')} letras={120} />
        <Area rotulo="Mensaje" {...de('message')} letras={2000} />
        <Elegir rotulo="Cómo llegó" valor={v.source} alCambiar={(s) => setV((a) => ({ ...a, source: s as Source }))} opciones={SOURCES.map((s) => [s, SOURCE_LABEL[s]] as const)} />
        <Falla falla={falla} />
        <Boton type="submit" principal entero ocupado={ocupado} mientras="Guardando…">Guardar</Boton>
      </form>
    </Hoja>
  );
}
