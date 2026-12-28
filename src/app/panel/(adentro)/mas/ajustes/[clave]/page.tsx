import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Calendario, Contacto, Medicion, Modulos, Sitio, Zona } from '@/components/panel/mas/Ajustes';
import { leerAjustes, pedirCarga } from '@/lib/panel/lectura';
import { requireAdmin } from '@/server/auth';

export const metadata: Metadata = { title: 'Ajustes' };

export default async function Ajuste({ params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  await requireAdmin({ duena: clave === 'contacto' });
  await pedirCarga();
  const a = await leerAjustes();
  switch (clave) {
    case 'contacto': return <Contacto inicial={a.contacto} />;
    case 'zona': return <Zona inicial={a.zona} />;
    case 'modulos': return <Modulos inicial={a.modulos} />;
    case 'calendario': return <Calendario inicial={a.calendario} />;
    case 'medicion': return <Medicion inicial={a.medicion} />;
    case 'sitio': return <Sitio inicial={a.sitio} />;
  }
  notFound();
}
