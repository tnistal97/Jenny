// La puerta de marcas y equipos: una foto, para qué trabaja, algunos trabajos y el pedido de presupuesto.
import type { Metadata } from 'next';
import { BotonEscribir, BotonLinea } from '@/components/sitio/Boton';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, MENSAJE_PRODUCCION, parrafos } from '@/components/sitio/navegacion';
import { PedidoForm } from '@/components/sitio/PedidoForm';
import { Preguntas } from '@/components/sitio/Preguntas';
import { Retrato } from '@/components/sitio/Retrato';
import { Tarjeta } from '@/components/sitio/Trabajos';
import { breadcrumbs } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';
import { destino, Ld, metadatosDePagina } from '../comun';

export async function generateMetadata(): Promise<Metadata> { return metadatosDePagina('producciones', (await getSite()).pages.producciones.photos.foto?.photo); }

export default async function Producciones() {
  const site = await getSite();
  const { fields, photos } = site.pages.producciones;
  const directo = escribirle(site, MENSAJE_PRODUCCION);
  const { email, emailVisible } = site.settings.contacto;
  // Sin una foto elegida, la de un trabajo que busque producciones.
  const deTrabajo = site.projects.find((p) => p.audience === 'produccion') ?? site.projects[0];
  const foto = photos.foto ?? (deTrabajo && { photo: deTrabajo.cover.photo, view: 'completa' });
  const trabajos = [...site.projects].sort((a, b) => Number(b.audience === 'produccion') - Number(a.audience === 'produccion')).slice(0, 3);
  const pedir = fields.pedidoTitulo || 'Pedí presupuesto';
  return (
    <Marco site={site} ruta="/producciones/" escribir={directo}>
      <div className={foto ? 'ancho dupla' : 'ancho dupla sin-foto'}>
        <div>
          <header className="cima">
            <p className="etiqueta">Para marcas y equipos</p><h1>{fields.titulo || 'Producciones'}</h1>
            {parrafos(fields.bajada).map((p) => <p className="bajada" key={p}>{p}</p>)}
            <p className="botones"><BotonLinea href="#pedido">{pedir}</BotonLinea><BotonEscribir accion={directo} /></p>
            {email && emailVisible && <p className="menor">O por mail: <a className="enlace" href={`mailto:${email}`}>{email}</a></p>}
          </header>
          {(fields.como || fields.presupuesto) && <dl className="detalles"><div><dt>{fields.presupuestoTitulo || 'Cómo se presupuesta'}</dt><dd>{[...parrafos(fields.presupuesto), ...parrafos(fields.como)].map((p) => <p key={p}>{p}</p>)}</dd></div></dl>}
        </div>
        {foto && <Retrato className="dupla-foto" foto={foto.photo} vista={foto.view} sizes="(min-width: 64rem) 560px, 92vw" prioridad />}
      </div>
      {trabajos.length > 1 && <section className="seccion crema" aria-labelledby="trabajos"><div className="ancho"><h2 className="etiqueta" id="trabajos">Trabajos</h2><div className="tarjetas">{trabajos.map((t) => <Tarjeta key={t.key} t={t} nivel="h3" />)}</div></div></section>}
      <div className="consulta"><PedidoForm {...destino(site)} titulo={pedir} bajada={fields.pedido} referencias={Object.fromEntries(site.projects.map((p) => [p.key, p.title]))} /></div>
      {/* Con una sola pregunta no hay lista: ya está contestada en el texto de arriba. */}
      {site.faqs.filter((f) => f.scope === 'producciones').length > 1 && <Preguntas site={site} de="producciones" />}
      <Ld nodo={{ '@context': 'https://schema.org', ...breadcrumbs(siteUrl(), [['Producciones', '/producciones/']]) }} />
    </Marco>
  );
}
