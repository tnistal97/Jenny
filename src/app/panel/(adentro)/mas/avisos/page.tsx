import type { Metadata } from 'next';
import { AvisosDelCelular } from '@/components/panel/mas/AvisosDelCelular';
import { Pantalla } from '@/components/panel/Pantalla';
import { requireAdmin } from '@/server/auth';
import { pushPublicKey } from '@/server/avisos';

export const metadata: Metadata = { title: 'Avisos' };

export default async function PaginaDeAvisos() {
  await requireAdmin({ duena: true });
  return <Pantalla titulo="Avisos en este celular" volver={{ texto: 'Más', ruta: '/panel/mas/' }}><AvisosDelCelular clave={pushPublicKey()} /></Pantalla>;
}
