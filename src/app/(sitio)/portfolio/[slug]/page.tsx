// La página de un trabajo o la de una categoría.
import type { Metadata } from 'next';
import { Ficha } from '@/components/sitio/Ficha';
import { Marco } from '@/components/sitio/Marco';
import { accionDeTrabajo, escribirle, mensajeGeneral } from '@/components/sitio/navegacion';
import { Categorias, Tarjeta } from '@/components/sitio/Trabajos';
import { breadcrumbs, projectLd } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getPublishedSite, getSite } from '@/server/sitio';
import { Ld, metadatos, noEsta } from '../../comun';

interface Props { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const site = await getPublishedSite();
  return [...site.projects, ...site.categories].map((x) => ({ slug: x.key }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ slug }, site] = [await params, await getSite()];
  const t = site.projects.find((p) => p.key === slug);
  if (t) return metadatos(site, { title: t.seo.title || `${t.title} | Jenny Rojas`, description: t.seo.description || t.summary, path: t.path, index: t.indexable, photo: t.cover.photo });
  const c = site.categories.find((x) => x.key === slug);
  // Una lista es un camino para quien ya está en el sitio, no una puerta de entrada: no se ofrece a Google.
  if (c) return metadatos(site, { title: `${c.name} | Portfolio de Jenny Rojas`, description: `${c.description || `${c.name}.`} Trabajos de Jenny Rojas, makeup, hair & brow artist en Buenos Aires.`, path: c.path, index: false, photo: site.projects.find((p) => p.key === c.projects[0])?.cover.photo });
  return {};
}

export default async function Pagina({ params }: Props) {
  const [{ slug }, site] = [await params, await getSite()];
  const t = site.projects.find((p) => p.key === slug);
  if (t) {
    return (
      <Marco site={site} ruta={t.path} escribir={accionDeTrabajo(site, t).accion}>
        <Ficha site={site} t={t} url={`${siteUrl()}${t.path}`} />
        <Ld nodo={projectLd(t, siteUrl())} />
      </Marco>
    );
  }
  const c = site.categories.find((x) => x.key === slug);
  if (!c) return noEsta(`/portfolio/${slug}/`);
  return (
    <Marco site={site} ruta={c.path} escribir={escribirle(site, mensajeGeneral(c.key))}>
      <div className="ancho">
        <header className="cima cima-linea">
          <nav className="migas" aria-label="Dónde estás"><ol><li><a href="/portfolio/">Portfolio</a></li><li aria-current="page">{c.name}</li></ol></nav>
          <h1>{c.name}</h1>{c.description && <p className="bajada">{c.description}</p>}
        </header>
        <Categorias site={site} actual={c.key} />
        <div className="tarjetas tarjetas-solas">{site.projects.filter((p) => c.projects.includes(p.key)).map((p) => <Tarjeta key={p.key} t={p} />)}</div>
      </div>
      <Ld nodo={{ '@context': 'https://schema.org', ...breadcrumbs(siteUrl(), [['Portfolio', '/portfolio/'], [c.name, c.path]]) }} />
    </Marco>
  );
}
