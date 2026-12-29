import type { Metadata } from 'next';
import Link from 'next/link';
import { SubirSueltas } from '@/components/panel/fotos/SubirSueltas';
import { Pantalla } from '@/components/panel/Pantalla';
import { estadoCorto, sinFecha, tienePermiso } from '@/lib/panel/fotos';
import { pedirCarga } from '@/lib/panel/lectura';
import { requireAdmin } from '@/server/auth';
import { listPhotos } from '@/server/fotos/gestion';

export const metadata: Metadata = { title: 'Fotos' };

const VISTAS = ['todas', 'faltan', 'pedir', 'plazo', 'retiradas'] as const;
const VACIAS: Record<(typeof VISTAS)[number], string> = {
  todas: 'Las fotos aparecen cuando cargás un trabajo. También podés subir una suelta, como tu retrato.',
  faltan: 'A ninguna le falta nada.',
  pedir: 'Todas las que se ven tienen su permiso escrito.',
  plazo: 'Ninguna se está mostrando por un plazo.',
  retiradas: 'No retiraste ninguna. Si alguien te pide que saques una foto, abrila y tocá «Retirar ya».',
};

export default async function Fotos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireAdmin();
  await pedirCarga();
  const { ver } = await searchParams;
  const vista = VISTAS.find((v) => v === ver) ?? 'todas';
  const todas = (await listPhotos()).map(sinFecha);
  const sinConstancia = todas.filter((f) => f.blockers.length === 0 && !tienePermiso(f));
  const grupos = {
    todas,
    faltan: todas.filter((f) => f.blockers.length > 0),
    pedir: sinConstancia.filter((f) => f.ownerDecision),
    plazo: sinConstancia.filter((f) => !f.ownerDecision),
    retiradas: (await listPhotos({ retired: true })).map(sinFecha),
  };
  const nombres = { todas: 'Todas', faltan: 'Les falta algo', pedir: 'Falta pedir permiso', plazo: 'Por un plazo', retiradas: 'Retiradas' };
  const fotos = grupos[vista];
  return (
    <Pantalla titulo="Fotos" ancho volver={{ texto: 'Más', ruta: '/panel/mas/' }}>
      <nav className="pestanas" aria-label="Qué fotos ver">
        {VISTAS.filter((v) => !(v === 'plazo' || v === 'pedir') || v === vista || grupos[v].length > 0).map((v) => <Link key={v} href={v === 'todas' ? '/panel/fotos/' : `/panel/fotos/?ver=${v}`} aria-current={vista === v ? 'page' : undefined} scroll={false}>{nombres[v]} <span className="cifra suave">{grupos[v].length}</span></Link>)}
      </nav>
      {fotos.length === 0 ? <div className="vacio"><p>{VACIAS[vista]}</p></div> : (
        <ul className="muro">
          {fotos.map((f) => (
            <li key={f.id}>
              <Link href={`/panel/fotos/${f.id}/`}>
                {f.thumb ? <img src={f.thumb} alt={f.alt ?? 'Foto sin descripción'} loading="lazy" style={{ objectPosition: `${f.focal.x}% ${f.focal.y}%` }} /> : f.retired && f.original ? <img className="retirada" src={`/api/panel/miniatura/${f.id}/`} alt={f.alt ?? 'Foto sin descripción'} loading="lazy" style={{ objectPosition: `${f.focal.x}% ${f.focal.y}%` }} /> : <span className="hueco">{f.retired ? 'Sin imagen' : ''}</span>}
                <span><b className={f.blockers.length ? 'falta' : undefined}>{estadoCorto(f)}</b>{f.usedIn.length === 0 && !f.retired && <small>Sin usar</small>}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(vista === 'todas' || vista === 'faltan') && <SubirSueltas principal={todas.length === 0} />}
    </Pantalla>
  );
}
