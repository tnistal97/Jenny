// Quién es: la misma sección de Inicio, con todo lo que haya contado, y algunos de sus trabajos.
import type { Metadata } from 'next';
import { SobreMi } from '@/components/sitio/Inicio';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral } from '@/components/sitio/navegacion';
import { Tarjeta } from '@/components/sitio/Trabajos';
import { profileLd } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';
import { Ld, metadatosDePagina } from '../comun';

export async function generateMetadata(): Promise<Metadata> { return metadatosDePagina('sobre-jenny', (await getSite()).pages['sobre-jenny'].photos.foto?.photo); }

export default async function SobreJenny() {
  const site = await getSite();
  const escribir = escribirle(site, mensajeGeneral('sobre-jenny'));
  return (
    <Marco site={site} ruta="/sobre-jenny/" escribir={escribir}>
      <SobreMi site={site} escribir={escribir} enPagina />
      {site.projects.length > 0 && <section className="seccion crema" aria-labelledby="trabajos"><div className="ancho"><h2 className="etiqueta" id="trabajos">Trabajos</h2><div className="tarjetas">{site.projects.slice(0, 3).map((t) => <Tarjeta key={t.key} t={t} nivel="h3" />)}</div></div></section>}
      <Ld nodo={profileLd(site, siteUrl())} />
    </Marco>
  );
}
