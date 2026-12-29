import type { Metadata } from 'next';
import Link from 'next/link';
import { CargaInicial } from '@/components/panel/carga/CargaInicial';
import { Pantalla } from '@/components/panel/Pantalla';
import { seedPermission, seedPhotos } from '@/content/semilla';
import { PROVISIONAL_MAX_DAYS } from '@/domain/estados';
import { today } from '@/lib/fechas';
import { requireAdmin } from '@/server/auth';
import { importState } from '@/server/importar';

export const metadata: Metadata = { title: 'Carga inicial' };

export default async function Carga() {
  await requireAdmin();
  const estado = await importState();
  if (estado.done) {
    return (
      <Pantalla titulo="Carga inicial">
        <p className="parrafo">Ya está hecha: el sitio muestra lo que hay en el panel.</p>
        <p><Link className="texto-boton" href="/panel/">Ir al inicio</Link></p>
      </Pantalla>
    );
  }
  const minis = new Map(seedPhotos().map((f) => [f.id, f.views.completa?.files[0]?.webp ?? null]));
  return (
    <Pantalla titulo="Carga inicial" bajada="Pasa al panel las fotos y los textos que preparó el equipo. Se hace una sola vez.">
      <CargaInicial hoy={today()} maximo={PROVISIONAL_MAX_DAYS} decididas={estado.photos.every((f) => seedPermission(f.id).decision)} fotos={estado.photos.map((f) => ({ id: f.id, lista: f.ready, nombre: f.label, mini: minis.get(f.id) ?? null }))} />
    </Pantalla>
  );
}
