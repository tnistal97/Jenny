import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FichaDeTrabajo } from '@/components/panel/agenda/FichaDeTrabajo';
import { isValidDate, today } from '@/lib/fechas';
import { leerAjustes } from '@/lib/panel/lectura';
import { requireAdmin } from '@/server/auth';

export const metadata: Metadata = { title: 'Anotar un trabajo' };

export default async function Nuevo({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  await requireAdmin({ duena: true });
  if (!(await leerAjustes()).modulos.agenda) redirect('/panel/agenda/');
  const { dia = '' } = await searchParams;
  return <FichaDeTrabajo trabajo={{ id: null, title: '', status: 'tentativa', date: isValidDate(dia) ? dia : today(), from: '', to: '', before: 0, after: 0, location: '', notes: '', inquiryId: null, inquiryName: null }} />;
}
