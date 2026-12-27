// Quién es, en dos renglones, y dónde seguirla. La historia entera está en Sobre Jenny.
import type { Site } from '@/domain/sitio';
import { instagramUrl, parrafos } from './navegacion';

export function Presentacion({ site }: { site: Site }) {
  const texto = parrafos(site.pages.inicio.fields.presentacion);
  if (texto.length === 0) return null;
  const instagram = instagramUrl(site);
  return (
    <section className="presenta" aria-labelledby="presenta">
      <h2 id="presenta" className="oculto">Quién es Jenny</h2>
      {texto.map((p) => <p key={p}>{p}</p>)}
      <p className="salidas"><a className="enlace" href="/sobre-jenny/">Sobre Jenny</a>{instagram && <a className="enlace" href={instagram}>Seguila en @{site.settings.contacto.instagram}</a>}</p>
    </section>
  );
}
