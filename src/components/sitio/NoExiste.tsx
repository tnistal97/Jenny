// La página que no existe: lo dice y ofrece los trabajos, que es lo que venía a ver casi cualquiera.
import type { Site } from '@/domain/sitio';
import { cara } from '@/lib/encuadre';
import { Titulo } from './Letra';
import { Marco } from './Marco';
import { escribirle, mensajeGeneral } from './navegacion';
import { Plancha } from './Plancha';

export function NoExiste({ site }: { site: Site }) {
  return (
    <Marco site={site} ruta="" escribir={escribirle(site, mensajeGeneral(site, '404'))}>
      <div className="perdida">
        <Titulo texto="Esta página no está" />
        <p className="bajada">Puede haber cambiado de dirección.{site.projects.length > 0 && ' Estos son algunos trabajos de Jenny.'}</p>
        <p className="salidas">{site.projects.length > 0 ? <a className="boton alta" href="/portfolio/">Todos los trabajos</a> : <a className="boton alta" href="/servicios/">Ver los servicios</a>}<a className="enlace" href="/">Ir al inicio</a></p>
      </div>
      {site.projects.length > 0 && <section className="parecidos" aria-label="Trabajos"><Plancha piezas={site.projects.slice(0, 4).map((t) => ({ t, v: cara(t.cover.photo, 0.8, 330, 1.75), texto: t.summary }))} nivel="h2" /></section>}
    </Marco>
  );
}
