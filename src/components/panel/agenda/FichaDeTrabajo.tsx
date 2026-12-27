'use client';
// Un trabajo en la agenda. Se guarda con un botón y no solo: al confirmar, la base controla que no se pise con
// otro, y eso se pregunta una vez, con todo escrito.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { BOOKING_STATUS_LABEL, BOOKING_STATUSES, type BookingStatus } from '@/domain/estados';
import { enumerar } from '@/domain/mensajes';
import { avisar, avisarConDeshacer } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { Area, Elegir, Texto, Una } from '../campos';
import { Pantalla } from '../Pantalla';
import { Boton, Falla } from '../piezas';

export interface TrabajoAgendado { id: string | null; title: string; status: BookingStatus; date: string; from: string; to: string; before: number; after: number; location: string; notes: string; inquiryId: string | null; inquiryName: string | null }
const MARGENES = [0, 15, 30, 45, 60, 90, 120, 180].map((m) => [String(m), m === 0 ? 'Nada' : m < 60 ? `${m} minutos` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`] as const);

export function FichaDeTrabajo({ trabajo: t }: { trabajo: TrabajoAgendado }) {
  const router = useRouter();
  const [v, setV] = useState(t);
  const { ocupado, falla, enviar } = useEnvio();
  const campos = falla?.fields ?? {};
  const poner = (c: Partial<TrabajoAgendado>) => setV((a) => ({ ...a, ...c }));

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const { id, inquiryName: _, ...booking } = v;
    const r = await enviar(() => accion('agenda.guardar', { id, booking: { ...booking, location: v.location || null, notes: v.notes || null } }));
    if (!r?.ok) return;
    avisar(r.data.overlaps.length ? `Guardado. Ojo: a esa hora también está ${enumerar(r.data.overlaps)}.` : 'Guardado en la agenda.');
    router.push(`/panel/agenda/?mes=${v.date.slice(0, 7)}`);
    router.refresh();
  }
  async function pasarA(status: BookingStatus) {
    const antes = v.status;
    poner({ status });
    if (!v.id) return;
    const cambiar = (s: BookingStatus) => accion('agenda.estado', { id: v.id!, status: s });
    const r = await enviar(() => cambiar(status));
    if (!r?.ok) { poner({ status: antes }); return; }
    router.refresh();
    avisarConDeshacer(`Ahora está «${BOOKING_STATUS_LABEL[status]}».`, () => void cambiar(antes).then((x) => { if (x.ok) poner({ status: antes }); else avisar(x.message); router.refresh(); }));
  }
  const sinGuardar = JSON.stringify({ ...v, status: '' }) !== JSON.stringify({ ...t, status: '' });
  const estados = v.id ? BOOKING_STATUSES : (['tentativa', 'confirmada'] as const);
  return (
    <Pantalla titulo={t.id ? t.title : 'Anotar un trabajo'} volver={{ texto: 'Agenda', ruta: `/panel/agenda/?mes=${t.date.slice(0, 7)}` }} arriba={<span className="guardado" role="status">{sinGuardar ? 'Sin guardar todavía' : ''}</span>}
      bajada={t.inquiryId && <>De la consulta de <Link href={`/panel/consultas/${t.inquiryId}/`}>{t.inquiryName ?? 'esta persona'}</Link></>}>
      <form method="post" onSubmit={guardar} className="grupo">
        <Una rotulo="En qué está" valor={v.status} alCambiar={(s) => void pasarA(s)} opciones={estados.map((s) => [s, BOOKING_STATUS_LABEL[s]] as const)} ayuda={v.status === 'tentativa' ? 'Sin confirmar: puede haber más de una para el mismo día.' : v.status === 'confirmada' ? 'No puede haber otra confirmada a la misma hora.' : undefined} />
        <Texto rotulo="Nombre" valor={v.title} letras={120} alCambiar={(title) => poner({ title })} required problema={campos.title} placeholder="Editorial · Estudio Ejemplo" autoCapitalize="sentences" enterKeyHint="next" ayuda="Para reconocerlo. Solo lo ves vos." />
        <Texto rotulo="Fecha" type="date" required valor={v.date} alCambiar={(date) => poner({ date })} problema={campos.date} />
        <div className="dos">
          <Texto rotulo="Desde" type="time" required valor={v.from} alCambiar={(from) => poner({ from })} problema={campos.from} />
          <Texto rotulo="Hasta" type="time" required valor={v.to} alCambiar={(to) => poner({ to })} problema={campos.to} />
        </div>
        {v.from && v.to && v.to <= v.from && <p className="chico suave">Termina al día siguiente.</p>}
        <div className="dos">
          <Elegir rotulo="Antes" valor={String(v.before)} alCambiar={(x) => poner({ before: Number(x) })} opciones={MARGENES} problema={campos.before} />
          <Elegir rotulo="Después" valor={String(v.after)} alCambiar={(x) => poner({ after: Number(x) })} opciones={MARGENES} problema={campos.after} />
        </div>
        <p className="chico suave">Antes y después: el viaje, armar y guardar.</p>
        <Texto rotulo="Lugar" valor={v.location} letras={160} alCambiar={(location) => poner({ location })} problema={campos.location} autoCapitalize="words" />
        <Area rotulo="Notas" valor={v.notes} letras={2000} alCambiar={(notes) => poner({ notes })} problema={campos.notes} />
        <Falla falla={falla} />
        <Boton type="submit" principal entero ocupado={ocupado} mientras="Guardando…">Guardar</Boton>
        {v.id && <a className="boton entero" href={`/api/panel/calendario/${v.id}/`}>Sumarlo al calendario del iPhone</a>}
      </form>
    </Pantalla>
  );
}
