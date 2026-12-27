// Publicaciones de Instagram elegidas por Jenny. Se guardan acá: el sitio no le pide nada a Instagram ni deja que
// siga a quien visita.
import type { Site } from '@/domain/sitio';
import { Foto } from './Foto';
import { instagramUrl } from './navegacion';

const FORMATO = { foto: 'Foto', carrusel: 'Varias fotos', reel: 'Reel' } as const;
export function Publicaciones({ site }: { site: Site }) {
  const instagram = instagramUrl(site);
  if (site.posts.length === 0) return null;
  return (
    <section className="publicaciones" aria-labelledby="instagram">
      <header><h2 id="instagram" className="subtitulo alta">En Instagram</h2>{instagram && <a className="enlace" href={instagram}>Seguila en @{site.settings.contacto.instagram}</a>}</header>
      <ul>{site.posts.slice(0, 6).map((p) => <li key={p.id}><a href={p.url}><Foto foto={p.image.photo} vista={p.image.view} sizes="(min-width: 62rem) 16vw, 45vw" cubrir alt="" /><span>{p.caption || FORMATO[p.format]}</span></a></li>)}</ul>
    </section>
  );
}
