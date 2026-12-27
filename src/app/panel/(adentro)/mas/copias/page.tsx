import type { Metadata } from 'next';
import { BajarConsultas } from '@/components/panel/mas/BajarConsultas';
import { Pantalla } from '@/components/panel/Pantalla';
import { pedirCarga } from '@/lib/panel/lectura';
import { requireAdmin } from '@/server/auth';

export const metadata: Metadata = { title: 'Copias' };

export default async function Copias() {
  const { user } = await requireAdmin();
  await pedirCarga();
  return (
    <Pantalla titulo="Copias" volver={{ texto: 'Más', ruta: '/panel/mas/' }} bajada="Para tener lo tuyo aparte, además de las copias automáticas del alojamiento.">
      <section className="seccion">
        <header><h2>El contenido</h2><p className="parrafo suave">Trabajos, textos, ajustes y los datos de cada foto. No lleva consultas ni los archivos de las fotos. Sí dice quién dio permiso por cada una: guardalo donde solo entres vos.</p></header>
        {/* Una descarga: el enlace no cambia de pantalla. */}
        <div><a className="boton" href="/api/panel/descarga/?que=contenido" download>Bajar el contenido</a></div>
      </section>
      {user.role === 'duena' && (
        <section className="seccion">
          <header><h2>Las consultas</h2><p className="parrafo suave">Una planilla para abrir en Excel o en Numbers. Como tiene datos de personas, pide tu contraseña y el código.</p></header>
          <div><BajarConsultas /></div>
        </section>
      )}
    </Pantalla>
  );
}
