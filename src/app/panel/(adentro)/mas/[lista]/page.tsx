import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Archivados, type EnLista, Lista } from '@/components/panel/listas/Lista';
import { Nuevo } from '@/components/panel/listas/Nuevo';
import { Pantalla } from '@/components/panel/Pantalla';
import { contarArchivados, leerAjustes, leerFotosParaElegir, pedirCarga } from '@/lib/panel/lectura';
import { LISTAS } from '@/lib/panel/listas';
import { momento, situacion } from '@/lib/panel/palabras';
import { nombreDe, rutaDe, TIPOS } from '@/lib/panel/tipos';
import { requireAdmin } from '@/server/auth';
import { listDocuments } from '@/server/documentos';

interface Props { params: Promise<{ lista: string }>; searchParams: Promise<{ ver?: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = LISTAS[(await params).lista];
  return { title: l ? TIPOS[l.kind].muchos : 'No está' };
}

export default async function ListaDeMas({ params, searchParams }: Props) {
  await requireAdmin();
  await pedirCarga();
  const { lista } = await params;
  const l = Object.hasOwn(LISTAS, lista) ? LISTAS[lista] : undefined;
  if (!l) notFound();
  const { kind } = l;
  const { muchos, ruta } = TIPOS[kind];
  if ((await searchParams).ver === 'archivados') {
    const items = (await listDocuments(kind, { archived: true })).map((d) => ({ id: d.id, nombre: nombreDe(kind, d.key, d.draft), cuando: momento(d.archivedAt!) }));
    return <Pantalla titulo={`${muchos}: archivo`} volver={{ texto: muchos, ruta }}><Archivados kind={kind} items={items} /></Pantalla>;
  }
  const fotos = kind === 'publicacion' ? new Map((await leerFotosParaElegir()).map((f) => [f.id, f])) : null;
  const items = (await listDocuments(kind)).map((d): EnLista => {
    const tapa = fotos && 'photo' in d.draft && d.draft.photo ? fotos.get(d.draft.photo.photoId) : undefined;
    return { id: d.id, ruta: rutaDe(kind, d), nombre: nombreDe(kind, d.key, d.draft), estado: situacion(d), ...(fotos ? { mini: { src: tapa?.thumb ?? null, foco: tapa ? `${tapa.focal.x}% ${tapa.focal.y}%` : 'center' } } : {}) };
  });
  const archivados = await contarArchivados(kind);
  const apagado = l.modulo && !(await leerAjustes()).modulos[l.modulo];
  return (
    <Pantalla titulo={muchos} volver={{ texto: 'Más', ruta: '/panel/mas/' }} bajada={l.bajada}>
      {apagado && <p className="nota">Todavía no se ve en el sitio. Cargá lo que quieras y, cuando esté, <Link href="/panel/mas/ajustes/modulos/">prendelo en Ajustes</Link>.</p>}
      <Lista kind={kind} items={items} nuevo={<Nuevo kind={kind} ruta={ruta} {...l.nuevo} />} vacia={<><p>{l.vacia}</p><Nuevo kind={kind} ruta={ruta} principal {...l.nuevo} /></>} />
      {archivados > 0 && <p className="pie-de-lista"><Link className="texto-boton" href={`${ruta}?ver=archivados`}>Archivados ({archivados})</Link></p>}
    </Pantalla>
  );
}
