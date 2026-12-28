import type { Metadata } from 'next';
import { CargarConsulta } from '@/components/panel/consultas/CargarConsulta';
import { Pantalla } from '@/components/panel/Pantalla';
import { requireAdmin } from '@/server/auth';

export const metadata: Metadata = { title: 'Cargar una consulta' };

export default async function Nueva() {
  await requireAdmin({ duena: true });
  return (
    <Pantalla titulo="Cargar una consulta" volver={{ texto: 'Consultas', ruta: '/panel/consultas/' }} bajada="Con pegar el mensaje alcanza. Lo demás lo completás si lo sabés.">
      <CargarConsulta />
    </Pantalla>
  );
}
