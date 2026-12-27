import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { FichaDeTrabajo } from '@/components/panel/agenda/FichaDeTrabajo';
import { minuteToTime } from '@/lib/fechas';
import { leerAjustes } from '@/lib/panel/lectura';
import { bookingTimes, getBooking } from '@/server/agenda';
import { requireAdmin } from '@/server/auth';
import { getInquiry } from '@/server/consultas';

export const metadata: Metadata = { title: 'Trabajo en la agenda' };

export default async function Agendado({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin({ duena: true });
  if (!(await leerAjustes()).modulos.agenda) redirect('/panel/agenda/');
  const b = await getBooking((await params).id);
  if (!b) notFound();
  const h = bookingTimes(b);
  const consulta = b.inquiryId ? await getInquiry(b.inquiryId) : null;
  return (
    <FichaDeTrabajo key={b.id} trabajo={{
      id: b.id, title: b.title, status: b.status, date: h.date, from: minuteToTime(h.from), to: minuteToTime(h.to), before: b.beforeMinutes, after: b.afterMinutes, location: b.location ?? '', notes: b.notes ?? '',
      inquiryId: consulta ? b.inquiryId : null, inquiryName: consulta?.inquiry.contactName ?? null,
    }} />
  );
}
