// Una dirección del panel que no existe: responde el aviso del panel y no el del sitio.
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/auth';

export default async function NoExiste() {
  await requireAdmin();
  notFound();
}
