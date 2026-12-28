import type { Metadata } from 'next';
import { ConsultaForm } from '@/components/sitio/ConsultaForm';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral, rutaDeServicio } from '@/components/sitio/navegacion';
import { Preguntas } from '@/components/sitio/Preguntas';
import { Retrato } from '@/components/sitio/Retrato';
import { enlaceDe } from '@/components/sitio/Boton';
import { priceLine } from '@/domain/contenido';
import { breadcrumbs } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';
import { destino, Ld, metadatosDePagina } from '../comun';

export const generateMetadata = (): Promise<Metadata> => metadatosDePagina('servicios');

export default async function PaginaServicios() {
  const site = await getSite();
  const { fields } = site.pages.servicios;
  const { consultaTitulo, consulta } = site.pages.inicio.fields;
  return (
    <Marco site={site} ruta="/servicios/" escribir={escribirle(site, mensajeGeneral('servicios'))}>
      <div className="ancho">
        <header className="cima"><h1>{fields.titulo || 'Servicios'}</h1>{fields.bajada && <p className="bajada">{fields.bajada}</p>}</header>
        <ol className="lista-servicios">
          {site.services.map((s, i) => {
            const accion = escribirle(site, s.whatsapp, { servicio: s.key }), ruta = rutaDeServicio(s), propia = !ruta.includes('#');
            return (
              <li key={s.key} id={s.key} className={s.photo ? undefined : 'sin-foto'}>
                {s.photo && <Retrato foto={s.photo.photo} vista={s.photo.view} sizes="(min-width: 48rem) 240px, 92vw" alt="" />}
                <div>
                  <p className="indice-numero" aria-hidden="true">{String(i + 1).padStart(2, '0')}</p>
                  <h2>{propia ? <a href={ruta}>{s.name}</a> : s.name}</h2>
                  <p className="bajada">{s.lead}</p>
                  {(priceLine(s) || s.priceText) && <p className="menor">{priceLine(s) && <strong>{priceLine(s)} </strong>}{s.priceText}</p>}
                  <p className="servicio-salidas"><a className="enlace" {...enlaceDe(accion)}>Consultar por {s.name.toLowerCase()}</a>{propia && <a className="enlace" href={ruta}>Ver más</a>}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <Preguntas site={site} de="general" />
      <div className="consulta"><ConsultaForm {...destino(site)} pagina="servicios" titulo={consultaTitulo || 'Contame qué necesitás.'} bajada={consulta} /></div>
      <Ld nodo={{ '@context': 'https://schema.org', ...breadcrumbs(siteUrl(), [['Servicios', '/servicios/']]) }} />
    </Marco>
  );
}
