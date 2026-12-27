import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FichaDeFoto } from '@/components/panel/fotos/FichaDeFoto';
import { PROVISIONAL_MAX_DAYS } from '@/domain/estados';
import { addDays, today } from '@/lib/fechas';
import { sinFecha } from '@/lib/panel/fotos';
import { lugaresDe } from '@/lib/panel/lectura';
import { requireAdmin } from '@/server/auth';
import { getPhoto } from '@/server/fotos/gestion';

export const metadata: Metadata = { title: 'Foto' };

export default async function Foto({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const foto = await getPhoto((await params).id);
  if (!foto) notFound();
  return <FichaDeFoto key={foto.id} foto={sinFecha(foto)} lugares={await lugaresDe(foto.usedIn)} hoy={today()} ultimoDia={addDays(today(), PROVISIONAL_MAX_DAYS)} />;
}
