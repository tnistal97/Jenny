// La página de un servicio: /maquillaje/. En papel, porque es la de quien consulta. Existe solo si hay trabajos publicados que
// lo respaldan; si no, el servicio vive en /servicios/ y esta dirección lleva ahí.
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Fragment } from 'react';
import { ConsultaForm } from '@/components/sitio/ConsultaForm';
import { PieDeFoto } from '@/components/sitio/Creditos';
import { Cuadro } from '@/components/sitio/Cuadro';
import { Titulo } from '@/components/sitio/Letra';
import { Marco } from '@/components/sitio/Marco';
import { Matriz } from '@/components/sitio/Matriz';
import { escribirle, parrafos } from '@/components/sitio/navegacion';
import { priceLine } from '@/domain/contenido';
import { cara } from '@/lib/encuadre';
import { serviceLd } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getPublishedSite, getSite } from '@/server/sitio';
import { destino, enPapel, Ld, metadatos, noEsta } from '../comun';

export const viewport = enPapel;
interface Props { params: Promise<{ servicio: string }> }
export const generateStaticParams = async () => (await getPublishedSite()).services.filter((s) => s.path).map((s) => ({ servicio: s.key }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ servicio }, site] = [await params, await getSite()];
  const s = site.services.find((x) => x.key === servicio);
  return s?.path ? metadatos(site, { ...s.seo, path: s.path, photo: s.photo?.photo }) : {};
}

export default async function PaginaServicio({ params }: Props) {
  const [{ servicio }, site] = [await params, await getSite()];
  const s = site.services.find((x) => x.key === servicio);
  if (!s) return noEsta(`/${servicio}/`);
  if (!s.path) redirect(`/servicios/#${s.key}`);
  const accion = escribirle(site, s.whatsapp, { servicio: s.key });
  // Lo que no tiene página propia vive en /servicios/: quien entró buscando cejas lo encuentra acá.
  const desde = priceLine(s);
  const otros = site.services.filter((x) => x.key !== s.key);
  const propios = site.projects.filter((p) => s.projects.includes(p.key));
  // Sin una foto elegida, la del primero de sus trabajos: esta página tiene que mostrar piel.
  const foto = s.photo?.photo ?? propios[0]?.cover.photo;
  const deQuien = foto && site.projects.find((p) => p.photos.some((f) => f.photo.id === foto.id));
  const { comparadorTitulo = '', comparador = '' } = site.pages.portfolio.fields;
  return (
    <Marco site={site} ruta={s.path} escribir={accion} fondo="papel">
      <div className={foto ? 'servicio' : 'servicio sin-foto'}>
        <Titulo texto={s.heading} />
        {foto && (
          <figure className="servicio-foto">
            <div className="servicio-marco"><Cuadro ancho={cara(foto, 0.95, 760, 3)} celular={cara(foto, 0.95, 420, 2.4)} vw={56} prioridad /></div>
            {deQuien && <figcaption><PieDeFoto t={deQuien} /></figcaption>}
          </figure>
        )}
        <div className="servicio-texto">
          <p className="lead">{s.lead}</p>
          <p data-contacto=""><a className="boton alta" href={accion.href} {...(accion.wa ? { 'data-wa': '' } : {})}>{accion.texto}</a></p>
          {otros.length > 0 && <p className="servicio-otros">¿Buscás {otros.map((x, i) => <Fragment key={x.key}>{i > 0 && (i === otros.length - 1 ? ' o ' : ', ')}<a className="enlace" href={x.path ?? `/servicios/#${x.key}`}>{x.name.toLowerCase()}</a></Fragment>)}?</p>}
          <dl className="datos">
            {s.blocks.map((b) => <div key={b.title}><dt>{b.title}</dt><dd>{parrafos(b.text).map((p) => <p key={p}>{p}</p>)}</dd></div>)}
            {(desde || s.priceText) && <div><dt>Cuánto sale</dt><dd>{desde && <p><strong>{desde}</strong></p>}{s.priceText && <p>{s.priceText}</p>}</dd></div>}
          </dl>
        </div>
      </div>
      <Matriz titulo={comparadorTitulo || 'A la misma distancia'} bajada={comparador} trabajos={propios} />
      <ConsultaForm {...destino(site)} pagina={s.key} servicio={s.craft ?? undefined} titulo={site.pages.inicio.fields.cierreTitulo || 'Escribile a Jenny'} bajada={site.pages.inicio.fields.cierre} />
      <Ld nodo={serviceLd(s, site, siteUrl())} />
    </Marco>
  );
}
