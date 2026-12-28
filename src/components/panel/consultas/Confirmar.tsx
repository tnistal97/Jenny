'use client';
import { useRouter } from 'next/navigation';
import { type FormEvent, useRef, useState } from 'react';
import { confirmationMessage, enumerar } from '@/domain/mensajes';
import type { Failure } from '@/domain/resultado';
import { accion } from '@/lib/panel/cliente';
import { enlaceDeWhatsapp, paraWhatsapp } from '@/lib/panel/consulta';
import { useEnvio } from '@/lib/panel/envio';
import { Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Boton, copiar, Falla } from '../piezas';
import type { ConsultaAbierta } from './FichaDeConsulta';
import { tipoDeConsulta } from './FilaDeConsulta';

/** Primero queda confirmado y después se avisa: si la agenda dice que se pisa con otro trabajo, no salió nada. */
export function Confirmar({ c, conAgenda, alCerrar }: { c: ConsultaAbierta; conAgenda: boolean; alCerrar: () => void }) {
  const router = useRouter();
  const { ocupado, falla, enviar } = useEnvio();
  const [v, setV] = useState({ fecha: c.eventDate ?? '', desde: '', hasta: '', lugar: c.location ?? '' });
  const [hecho, setHecho] = useState<{ trabajo: string | null; cerca: string[] } | null>(null);
  const [copiado, setCopiado] = useState('');
  // Si se corta después de anotarlo en la agenda, el segundo intento corrige ese mismo trabajo: otro igual se pisaría con él.
  const anotado = useRef<string | null>(null);
  const campos = { ...falla?.fields };
  const mensaje = confirmationMessage({ name: c.contactName?.split(/\s+/)[0], date: v.fecha, time: v.desde || null, location: v.lugar });
  const cerrar = () => { alCerrar(); router.refresh(); };

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    const r = await enviar(async (): Promise<{ ok: true; data: { trabajo: string | null; cerca: string[] } } | Failure> => {
      let trabajo: string | null = null;
      let cerca: string[] = [];
      if (conAgenda) {
        const a = await accion('agenda.guardar', { id: anotado.current, booking: {
          title: [c.contactName ?? 'Sin nombre', c.brief.company, tipoDeConsulta({ kind: c.kind, type: c.brief.type ?? null })].filter(Boolean).join(' · ').slice(0, 120),
          status: 'confirmada', date: v.fecha, from: v.desde, to: v.hasta, location: v.lugar || null, inquiryId: c.id,
        } });
        if (!a.ok) return a;
        trabajo = anotado.current = a.data.id;
        cerca = a.data.overlaps;
      }
      const d = await accion('consulta.guardar', { id: c.id, fields: { eventDate: v.fecha || null, location: v.lugar || null } });
      if (!d.ok) return d;
      const s = await accion('consulta.estado', { id: c.id, status: 'confirmada' });
      return s.ok ? { ok: true, data: { trabajo, cerca } } : s;
    });
    if (r?.ok) setHecho(r.data);
  }

  if (hecho) {
    return (
      <Hoja titulo="Confirmada" alCerrar={cerrar}>
        <p role="status">{hecho.trabajo ? 'Quedó en tu agenda.' : 'Quedó como confirmada.'} Falta avisarle.</p>
        {hecho.cerca.length > 0 && <p className="nota">A esa hora también tenés, sin confirmar: {enumerar(hecho.cerca)}.</p>}
        <p className="mensaje">{mensaje}</p>
        {paraWhatsapp(c.contactPhone)
          ? <a className="boton principal entero" href={enlaceDeWhatsapp(c.contactPhone, mensaje)} target="_blank" rel="noopener">Avisarle por WhatsApp</a>
          : <Boton principal entero onClick={async () => setCopiado((await copiar(mensaje)) ? 'Copiado. Pegalo donde estén hablando.' : 'No se pudo copiar. Seleccionalo con el dedo.')}>Copiar el mensaje</Boton>}
        <span role="status" className="chico suave">{copiado}</span>
        {hecho.trabajo && <a className="boton entero" href={`/api/panel/calendario/${hecho.trabajo}/`}>Sumarlo al calendario del iPhone</a>}
      </Hoja>
    );
  }
  return (
    <Hoja titulo="Confirmar el trabajo" alCerrar={alCerrar}>
      <form method="post" onSubmit={confirmar}>
        <Texto rotulo="Fecha" type="date" required valor={v.fecha} alCambiar={(fecha) => setV((a) => ({ ...a, fecha }))} problema={campos.date ?? campos.eventDate} />
        <div className="dos">
          <Texto rotulo={conAgenda ? 'Desde' : 'Hora'} type="time" required={conAgenda} valor={v.desde} alCambiar={(desde) => setV((a) => ({ ...a, desde }))} problema={campos.from} />
          {conAgenda && <Texto rotulo="Hasta" type="time" required valor={v.hasta} alCambiar={(hasta) => setV((a) => ({ ...a, hasta }))} problema={campos.to} />}
        </div>
        <Texto rotulo="Lugar" valor={v.lugar} letras={120} alCambiar={(lugar) => setV((a) => ({ ...a, lugar }))} problema={campos.location} autoCapitalize="words" enterKeyHint="done" />
        <p className="chico suave">{conAgenda ? 'Se anota en tu agenda. Después te armamos el mensaje para avisarle.' : 'Después te armamos el mensaje para avisarle.'}</p>
        <Falla falla={falla} />
        <Boton type="submit" principal entero ocupado={ocupado} mientras="Confirmando…">Confirmar</Boton>
      </form>
    </Hoja>
  );
}
