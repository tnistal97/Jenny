// La página que no existe: lo dice y ofrece los trabajos, que es lo que venía a ver casi cualquiera.
import type { Site } from '@/domain/sitio';
import { BotonLinea } from './Boton';
import { Marco } from './Marco';
import { escribirle, mensajeGeneral } from './navegacion';
import { Tarjeta } from './Trabajos';

export function NoExiste({ site }: { site: Site }) {
  const hay = site.projects.length > 0;
  return (
    <Marco site={site} ruta="" escribir={escribirle(site, mensajeGeneral('404'))}>
      <div className="ancho">
        <header className="cima">
          <h1>Esta página no está</h1>
          <p className="bajada">Puede haber cambiado de dirección.{hay && ' Estos son algunos de mis trabajos.'}</p>
          <p className="botones"><a className="boton" href="/">Ir al inicio</a>{hay && <BotonLinea href="/portfolio/">Ver trabajos</BotonLinea>}</p>
        </header>
        {hay && <div className="tarjetas tarjetas-solas">{site.projects.slice(0, 3).map((t) => <Tarjeta key={t.key} t={t} />)}</div>}
      </div>
    </Marco>
  );
}
