// La ficha de un trabajo o, cuando hay trabajos suficientes, la página de un rasgo o de un tipo de trabajo.
import type { Metadata } from 'next';
import { Ficha } from '@/components/sitio/Ficha';
import { Titulo } from '@/components/sitio/Letra';
import { Marco } from '@/components/sitio/Marco';
import { accionDeTrabajo, escribirle, mensajeGeneral } from '@/components/sitio/navegacion';
import { Enteros } from '@/components/sitio/Obra';
import { Rasgo, Vistas } from '@/components/sitio/Vistas';
import { TRAITS } from '@/domain/estados';
import { TRAIT_KEY } from '@/domain/sitio';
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
  if (c) return metadatos(site, { title: `${c.name} | Portfolio de Jenny Rojas`, description: c.description || `Trabajos de maquillaje de Jenny Rojas: ${c.name.toLowerCase()}.`, path: c.path, index: false, photo: site.projects.find((p) => p.key === c.projects[0])?.cover.photo });
  return {};
}

export default async function Pagina({ params }: Props) {
  const [{ slug }, site] = [await params, await getSite()];
  const t = site.projects.find((p) => p.key === slug);
  if (t) {
    return (
      <Marco site={site} ruta={t.path} escribir={accionDeTrabajo(site, t).directo}>
        <Ficha site={site} t={t} url={`${siteUrl()}${t.path}`} />
        <Ld nodo={projectLd(t, siteUrl())} />
      </Marco>
    );
  }
  const c = site.categories.find((x) => x.key === slug);
  if (!c) return noEsta(`/portfolio/${slug}/`);
  const rasgo = TRAITS.find((r) => TRAIT_KEY[r] === c.key);
  return (
    <Marco site={site} ruta={c.path} escribir={escribirle(site, mensajeGeneral(site, c.key))}>
      <header className="cima">
        <Titulo texto={c.name} />
        {!rasgo && c.description && <p className="bajada">{c.description}</p>}
        <Vistas site={site} actual={c.key} />
      </header>
      {rasgo ? <Rasgo site={site} rasgo={rasgo} suelto /> : <Enteros trabajos={site.projects.filter((p) => c.projects.includes(p.key))} />}
      <Ld nodo={{ '@context': 'https://schema.org', ...breadcrumbs(siteUrl(), [['Portfolio', '/portfolio/'], [c.name, c.path]]) }} />
    </Marco>
  );
}
