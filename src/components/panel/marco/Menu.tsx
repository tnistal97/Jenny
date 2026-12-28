'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ElegirFotos } from '../fotos/ElegirFotos';
import { resumen, cola, SUELTAS } from '@/lib/panel/subidas';
import { useAlmacen } from '@/lib/panel/almacen';

const DE_MAS = ['/panel/mas', '/panel/fotos', '/panel/agenda', '/panel/carga'];

/** Abajo en el celular, a la izquierda en la computadora. Es la misma lista: cambia solo dónde se dibuja. */
export function Menu({ duena, nuevas, nombre, vacio }: { duena: boolean; nuevas: number; nombre: string; /** Falta la carga inicial: todavía no se puede crear nada. */ vacio: boolean }) {
  const ruta = usePathname();
  const en = (...bases: string[]) => (bases.some((b) => ruta === `${b}/` || ruta === b || ruta.startsWith(`${b}/`)) ? 'page' : undefined);
  const lugar = (href: string, texto: string, actual: 'page' | undefined, cuantas = 0) => (
    <li><Link className="lugar" href={href} aria-current={actual}>{texto}{cuantas > 0 && <><span className="cuantas" aria-hidden="true">{cuantas}</span><span className="oculto">, {cuantas === 1 ? '1 nueva' : `${cuantas} nuevas`}</span></>}</Link></li>
  );
  return (
    <nav className="menu" id="menu" aria-label="Panel" tabIndex={-1}>
      <p className="marca">Jenny Rojas</p>
      <EnCamino />
      <ul>
        {lugar('/panel/', 'Inicio', ruta === '/panel/' || ruta === '/panel' ? 'page' : undefined)}
        {duena && lugar('/panel/consultas/', 'Consultas', en('/panel/consultas'), nuevas)}
        {!vacio && <li><ElegirFotos className="lugar mas-trabajo"><span>Nuevo trabajo</span></ElegirFotos></li>}
        {lugar('/panel/trabajos/', 'Trabajos', en('/panel/trabajos'))}
        {lugar('/panel/mas/', 'Más', en(...DE_MAS))}
      </ul>
      <div className="pie">
        <span>{nombre}</span>
        {/* Otra página, con otra raíz: se abre aparte para no perder el panel. */}
        <a href="/" target="_blank" rel="noopener">Ver el sitio</a>
      </div>
    </nav>
  );
}

/** Si cambió de pantalla con fotos subiendo, la barra lo recuerda. */
function EnCamino() {
  const { fotos, cortada } = useAlmacen(cola);
  const ruta = usePathname();
  const r = resumen(fotos);
  // Las que terminaron esperan a que se abra su trabajo: ahí se suman a la lista.
  const destino = fotos.find((f) => (f.etapa !== 'lista' && f.etapa !== 'fallo') || (f.etapa === 'lista' && !f.puesta))?.destino;
  if (!destino) return null;
  const donde = destino === SUELTAS ? '/panel/fotos/' : `/panel/trabajos/${destino}/`;
  if (ruta === donde) return null;
  if (!r.enCurso) return <Link className="en-camino" href={donde}>Las fotos ya subieron. Volvé a tu trabajo</Link>;
  return <Link className="en-camino" href={donde}>{cortada ? `Se cortó la conexión: van ${r.subidas} de ${r.total} fotos` : r.subidas < r.total ? `Subieron ${r.subidas} de ${r.total} fotos` : 'Preparando las fotos'}</Link>;
}
