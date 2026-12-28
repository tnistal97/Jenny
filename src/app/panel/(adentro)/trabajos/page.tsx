import type { Metadata } from 'next';
import Link from 'next/link';
import { ElegirFotos } from '@/components/panel/fotos/ElegirFotos';
import { Archivados, type EnLista, Lista } from '@/components/panel/listas/Lista';
import { Pantalla } from '@/components/panel/Pantalla';
import { contarArchivados, pedirCarga } from '@/lib/panel/lectura';
import { momento, plural, situacion } from '@/lib/panel/palabras';
import { nombreDe, rutaDe } from '@/lib/panel/tipos';
import { requireAdmin } from '@/server/auth';
import { listDocuments } from '@/server/documentos';
import { listPhotos } from '@/server/fotos/gestion';

export const metadata: Metadata = { title: 'Trabajos' };

export default async function Trabajos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireAdmin();
  await pedirCarga();
  if ((await searchParams).ver === 'archivados') {
    const archivados = await listDocuments('proyecto', { archived: true });
    return (
      <Pantalla titulo="Archivados" volver={{ texto: 'Trabajos', ruta: '/panel/trabajos/' }} bajada="Salieron del sitio y de la lista, pero no se borraron.">
        <Archivados kind="proyecto" items={archivados.map((d) => ({ id: d.id, nombre: nombreDe('proyecto', d.key, d.draft), cuando: momento(d.archivedAt!) }))} />
      </Pantalla>
    );
  }
  const trabajos = await listDocuments('proyecto');
  const fotos = new Map((await listPhotos()).map((f) => [f.id, f]));
  const archivados = await contarArchivados('proyecto');
  const items = trabajos.map((d): EnLista => {
    const tapa = d.draft.photos[0] && fotos.get(d.draft.photos[0].photoId);
    const seVe = d.published?.photos.some((p) => fotos.get(p.photoId)?.blockers.length === 0);
    return {
      id: d.id, ruta: rutaDe('proyecto', d), nombre: nombreDe('proyecto', d.key, d.draft), estado: situacion(d),
      detalle: d.published ? null : d.draft.photos.length ? plural(d.draft.photos.length, 'foto', 'fotos') : 'Sin fotos',
      problema: d.published && !seVe ? 'No se ve en el sitio: a sus fotos les falta permiso' : null,
      mini: { src: tapa?.thumb ?? null, foco: tapa ? `${tapa.focal.x}% ${tapa.focal.y}%` : 'center' }, destacado: d.draft.featured, guardado: { draft: d.draft, revision: d.revision },
    };
  });
  return (
    <Pantalla titulo="Trabajos" bajada={items.length > 0 ? 'En el orden en que se ven en el portfolio.' : undefined}>
      <Lista kind="proyecto" items={items} conDestacar vacia={<>
        <p>Tu portfolio empieza con un trabajo. Elegí las fotos y, mientras suben, contás qué hiciste.</p>
        <ElegirFotos className="boton principal archivo">Elegir fotos</ElegirFotos>
      </>} />
      <p className="grupo-botones pie-de-lista">
        <Link className="texto-boton" href="/panel/fotos/">Todas las fotos</Link>
        {archivados > 0 && <Link className="texto-boton" href="/panel/trabajos/?ver=archivados">Archivados ({archivados})</Link>}
      </p>
    </Pantalla>
  );
}
