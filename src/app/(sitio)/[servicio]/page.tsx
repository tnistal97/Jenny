// La página de un servicio: /maquillaje/. Existe solo si hay trabajos publicados que lo respaldan; si no, el servicio vive en
// /servicios/ y esta dirección lleva ahí.
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BotonEscribir, BotonLinea } from '@/components/sitio/Boton';
import { ConsultaForm } from '@/components/sitio/ConsultaForm';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, parrafos } from '@/components/sitio/navegacion';
import { Retrato } from '@/components/sitio/Retrato';
import { Tarjeta } from '@/components/sitio/Trabajos';
import { priceLine } from '@/domain/contenido';
import { serviceLd } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getPublishedSite, getSite } from '@/server/sitio';
import { destino, Ld, metadatos, noEsta } from '../comun';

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
  const accion = escribirle(site, s.whatsapp, { servicio: s.key }), desde = priceLine(s);
  const propios = site.projects.filter((p) => s.projects.includes(p.key));
  // Sin una foto elegida, la del primero de sus trabajos.
  const foto = s.photo?.photo ?? propios[0]?.cover.photo;
  const { consultaTitulo, consulta } = site.pages.inicio.fields;
  return (
    <Marco site={site} ruta={s.path} escribir={accion}>
      <div className={foto ? 'ancho dupla' : 'ancho dupla sin-foto'}>
        <div>
          <header className="cima"><p className="etiqueta">{s.name}</p><h1>{s.heading || s.name}</h1><p className="bajada">{s.lead}</p><p className="botones"><BotonEscribir accion={accion} /><BotonLinea href="/servicios/">Todos los servicios</BotonLinea></p></header>
          <dl className="detalles">
            {s.blocks.map((b) => <div key={b.title}><dt>{b.title}</dt><dd>{parrafos(b.text).map((p) => <p key={p}>{p}</p>)}</dd></div>)}
            {(desde || s.priceText) && <div><dt>Cuánto sale</dt><dd>{desde && <p><strong>{desde}</strong></p>}{s.priceText && <p>{s.priceText}</p>}</dd></div>}
          </dl>
        </div>
        {foto && <Retrato className="dupla-foto" foto={foto} sizes="(min-width: 64rem) 560px, 92vw" prioridad />}
      </div>
      {propios.length > 0 && <section className="seccion crema" aria-labelledby="trabajos"><div className="ancho"><h2 className="etiqueta" id="trabajos">Trabajos</h2><div className="tarjetas">{propios.slice(0, 6).map((t) => <Tarjeta key={t.key} t={t} nivel="h3" />)}</div></div></section>}
      <div className="consulta"><ConsultaForm {...destino(site)} pagina={s.key} servicio={s.craft ?? undefined} titulo={consultaTitulo || 'Contame qué necesitás.'} bajada={consulta} /></div>
      <Ld nodo={serviceLd(s, site, siteUrl())} />
    </Marco>
  );
}
