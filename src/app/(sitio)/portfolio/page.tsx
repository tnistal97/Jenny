// Dos lecturas de lo mismo. La lenta: cada trabajo en su fila. La rápida: un rasgo de cerca por trabajo, todos los ojos
// juntos, todas las bocas juntas. Cambian con un ancla, así que cada una tiene su dirección, Atrás funciona y no hace falta
// JavaScript. Cuando hay trabajos suficientes, un rasgo pasa a tener su propia página (ver FILTER_MIN_* en domain/sitio.ts).
import type { Metadata } from 'next';
import { Titulo } from '@/components/sitio/Letra';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral } from '@/components/sitio/navegacion';
import { Enteros } from '@/components/sitio/Obra';
import { Rasgo, Vistas } from '@/components/sitio/Vistas';
import { TRAITS } from '@/domain/estados';
import { TRAIT_KEY } from '@/domain/sitio';
import { getSite } from '@/server/sitio';
import { metadatosDePagina } from '../comun';

export async function generateMetadata(): Promise<Metadata> { return metadatosDePagina('portfolio', (await getSite()).projects[0]?.cover.photo); }

export default async function Portfolio() {
  const site = await getSite();
  const { fields } = site.pages.portfolio;
  const escribir = escribirle(site, mensajeGeneral(site, 'portfolio'));
  const conPagina = new Set(site.categories.map((c) => c.key));
  return (
    <Marco site={site} ruta="/portfolio/" escribir={escribir}>
      <header className="cima">
        <Titulo texto={fields.titulo || 'Trabajos'} />
        {fields.bajada && site.projects.length > 0 && <p className="bajada">{fields.bajada}</p>}
        {site.projects.length > 1 && <Vistas site={site} />}
      </header>
      {site.projects.length === 0 && (
        <div className="pronto" data-contacto="">
          <p className="lead">Pronto, los primeros trabajos. Mientras tanto, contale a Jenny qué necesitás.</p>
          <p><a className="boton alta" href={escribir.href} {...(escribir.wa ? { 'data-wa': '' } : {})}>{escribir.texto}</a></p>
        </div>
      )}
      <section id="enteros" className="vista" aria-label="Enteros"><Enteros trabajos={site.projects} /></section>
      {site.projects.length > 1 && TRAITS.filter((r) => !conPagina.has(TRAIT_KEY[r])).map((r) => <Rasgo key={r} site={site} rasgo={r} />)}
    </Marco>
  );
}
