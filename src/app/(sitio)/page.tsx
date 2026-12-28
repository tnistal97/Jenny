// De noche se mira: la portada y los trabajos. En papel se escribe: qué se le puede pedir, a quién y cómo.
import type { Metadata } from 'next';
import { Colaboraciones } from '@/components/sitio/Colaboraciones';
import { ConsultaForm } from '@/components/sitio/ConsultaForm';
import { DeCerca } from '@/components/sitio/DeCerca';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral } from '@/components/sitio/navegacion';
import { Obras } from '@/components/sitio/Obra';
import { ParaProduccion } from '@/components/sitio/ParaProduccion';
import { aficheDeInicio, Portada } from '@/components/sitio/Portada';
import { Preguntas } from '@/components/sitio/Preguntas';
import { Presentacion } from '@/components/sitio/Presentacion';
import { Publicaciones } from '@/components/sitio/Publicaciones';
import { ParaVos } from '@/components/sitio/Servicios';
import { Testimonios } from '@/components/sitio/Testimonios';
import type { Site } from '@/domain/sitio';
import { homeLd } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';
import { destino, Ld, metadatosDePagina } from './comun';

const CUANTOS = 3;
/** Los destacados, sin repetir la foto de la portada. Si no alcanzan, siguen los demás en el orden de Jenny. */
function elegidos(site: Site, portada: string | undefined) {
  const otros = site.projects.filter((p) => !p.photos.some((f) => f.photo.id === portada));
  return [...otros.filter((p) => p.featured), ...otros.filter((p) => !p.featured)].slice(0, CUANTOS);
}

export async function generateMetadata(): Promise<Metadata> { return metadatosDePagina('inicio', aficheDeInicio(await getSite())?.imagen.photo); }

export default async function Inicio() {
  const site = await getSite();
  const { fields } = site.pages.inicio;
  const { pedidoTitulo, pedido } = site.pages.producciones.fields;
  const a = aficheDeInicio(site);
  const lista = elegidos(site, a?.imagen.photo.id);
  const escribir = escribirle(site, mensajeGeneral(site, 'inicio'));
  return (
    <Marco site={site} ruta="/" escribir={escribir} conPortada>
      <Portada site={site} a={a} titulo={fields.titulo ?? ''} escribir={escribir} />
      {lista.length > 0 && (
        <section className="elegidos" aria-labelledby="trabajos">
          <h2 id="trabajos" className="oculto">{fields.trabajosTitulo || 'Trabajos'}</h2>
          <Obras trabajos={lista} nivel="h3" acerca="cara" />
          <p className="todos"><a className="boton alta" href="/portfolio/">Todos los trabajos</a></p>
        </section>
      )}
      <DeCerca titulo={fields.filosofiaTitulo ?? ''} texto={fields.filosofia ?? ''} trabajos={site.projects} />
      <Colaboraciones trabajos={site.projects} />
      <Publicaciones site={site} />
      <div className="papel mitad">
        <Presentacion site={site} />
        <ParaVos site={site} />
        <ParaProduccion titulo={fields.produccionesTitulo || 'Para una producción'} texto={fields.producciones} accion={pedidoTitulo || 'Pedí presupuesto'} pie={pedido} />
        <Testimonios site={site} />
        <Preguntas site={site} />
        <ConsultaForm {...destino(site)} pagina="inicio" titulo={fields.cierreTitulo || 'Escribile a Jenny'} bajada={fields.cierre} />
      </div>
      <Ld nodo={homeLd(site, siteUrl())} />
    </Marco>
  );
}
