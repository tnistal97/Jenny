// El portfolio por categorías, como en la versión original. Cada categoría y cada trabajo tienen su página.
import type { Metadata } from 'next';
import { BotonEscribir } from '@/components/sitio/Boton';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral } from '@/components/sitio/navegacion';
import { Categoria, Categorias, Tarjeta } from '@/components/sitio/Trabajos';
import { getSite } from '@/server/sitio';
import { metadatosDePagina } from '../comun';

export async function generateMetadata(): Promise<Metadata> { return metadatosDePagina('portfolio', (await getSite()).projects[0]?.cover.photo); }

export default async function Portfolio() {
  const site = await getSite();
  const { fields } = site.pages.portfolio;
  const escribir = escribirle(site, mensajeGeneral('portfolio'));
  const porCategoria = site.categories.length > 1;
  return (
    <Marco site={site} ruta="/portfolio/" escribir={escribir}>
      <div className="ancho" data-trabajos={site.projects.map((t) => t.key).join(' ')}>
        <header className="cima cima-linea"><h1>{fields.titulo || 'Portfolio'}</h1>{fields.bajada && site.projects.length > 0 && <p className="bajada">{fields.bajada}</p>}</header>
        {site.projects.length === 0 && <div className="cima"><p className="bajada">Pronto, los primeros trabajos. Mientras tanto, contame qué necesitás.</p><p className="botones"><BotonEscribir accion={escribir} /></p></div>}
        {porCategoria && <Categorias site={site} />}
        <div className="tarjetas tarjetas-solas">{porCategoria ? site.categories.map((c, i) => <Categoria key={c.key} site={site} c={c} prioridad={i === 0} />) : site.projects.map((t) => <Tarjeta key={t.key} t={t} />)}</div>
      </div>
    </Marco>
  );
}
