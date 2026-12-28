import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FichaDeConsulta } from '@/components/panel/consultas/FichaDeConsulta';
import { leerAjustes } from '@/lib/panel/lectura';
import { requireAdmin } from '@/server/auth';
import { getInquiry } from '@/server/consultas';

export const metadata: Metadata = { title: 'Consulta' };

export default async function Consulta({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin({ duena: true });
  const d = await getInquiry((await params).id);
  if (!d) notFound();
  const c = d.inquiry;
  return (
    <FichaDeConsulta key={c.id} conAgenda={(await leerAjustes()).modulos.agenda} otras={d.others} historia={d.events.map((e) => ({ ...e, at: e.at.toISOString() }))}
      consulta={{
        id: c.id, ref: c.ref, kind: c.kind, status: c.status, suspicious: c.suspicious, createdAt: c.createdAt.toISOString(), source: c.source, campaign: c.attribution.utmCampaign ?? null, page: c.page,
        contactName: c.contactName, contactPhone: c.contactPhone, contactEmail: c.contactEmail, contactInstagram: c.contactInstagram,
        eventDate: c.eventDate, location: c.location, people: c.people, brief: c.brief, message: c.message, notes: c.notes,
        quoteAmount: c.quoteAmount, quoteCurrency: c.quoteCurrency, quoteDetail: c.quoteDetail, quoteValidUntil: c.quoteValidUntil,
      }} />
  );
}
