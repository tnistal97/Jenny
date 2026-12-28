import type { Metadata } from 'next';
import { ConsultaForm } from '@/components/sitio/ConsultaForm';
import { Titulo } from '@/components/sitio/Letra';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral } from '@/components/sitio/navegacion';
import { ParaProduccion } from '@/components/sitio/ParaProduccion';
import { ListaDeServicios } from '@/components/sitio/Servicios';
import { breadcrumbs } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';
import { destino, enPapel, Ld, metadatosDePagina } from '../comun';

export const viewport = enPapel;
export const generateMetadata = (): Promise<Metadata> => metadatosDePagina('servicios');

export default async function PaginaServicios() {
  const site = await getSite();
  const { fields } = site.pages.servicios;
  const { produccionesTitulo, producciones, cierreTitulo, cierre } = site.pages.inicio.fields;
  return (
    <Marco site={site} ruta="/servicios/" escribir={escribirle(site, mensajeGeneral(site, 'servicios'))} fondo="papel">
      <header className="cima"><Titulo texto={fields.titulo || 'Servicios'} />{fields.bajada && <p className="bajada">{fields.bajada}</p>}</header>
      <ListaDeServicios site={site} />
      <ParaProduccion titulo={produccionesTitulo || 'Para una producción'} texto={producciones} accion={site.pages.producciones.fields.pedidoTitulo || 'Pedí presupuesto'} />
      <ConsultaForm {...destino(site)} pagina="servicios" titulo={cierreTitulo || 'Escribile a Jenny'} bajada={cierre} />
      <Ld nodo={{ '@context': 'https://schema.org', ...breadcrumbs(siteUrl(), [['Servicios', '/servicios/']]) }} />
    </Marco>
  );
}
