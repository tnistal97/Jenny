import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ActivarCodigo } from '@/components/panel/ingreso/ActivarCodigo';
import { requireAdmin } from '@/server/auth';

export const metadata: Metadata = { title: 'Activar el código' };

export default async function Activar() {
  const { user } = await requireAdmin({ setup: true });
  if (user.secondFactor) redirect('/panel/');
  return <ActivarCodigo email={user.email} />;
}
