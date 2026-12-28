// La puerta de marcas y equipos: una foto de set, para qué trabaja y la hoja de producción.
import type { Metadata } from 'next';
import { Colaboraciones } from '@/components/sitio/Colaboraciones';
import { Creditos } from '@/components/sitio/Creditos';
import { Cuadro } from '@/components/sitio/Cuadro';
import { Titulo } from '@/components/sitio/Letra';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, MENSAJE_PRODUCCION, parrafos } from '@/components/sitio/navegacion';
import { Muestra } from '@/components/sitio/Muestra';
import { PedidoForm } from '@/components/sitio/PedidoForm';
import { Preguntas } from '@/components/sitio/Preguntas';
import { encuadre, plano } from '@/lib/encuadre';
import { conTilde } from '@/lib/letra';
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
  const foto = photos.foto ?? (deTrabajo && { photo: deTrabajo.cover.photo, view: 'completa', caption: '' });
  const t = foto && site.projects.find((p) => p.photos.some((f) => f.photo.id === foto.photo.id));
  const elegida = foto && encuadre(foto.photo, foto.view);
  const pedir = fields.pedidoTitulo || 'Pedí presupuesto';
  return (
    <Marco site={site} ruta="/producciones/" escribir={{ href: '#pedido', texto: pedir, wa: false }}>
      <header className={foto ? 'set' : 'set sin-foto'}>
        {foto && elegida && <div className="set-foto"><Cuadro ancho={elegida.forma > 1.9 ? elegida : plano(foto.photo, 2.33)} celular={plano(foto.photo, 1.25)} vw={100} prioridad /></div>}
        <Titulo texto={fields.titulo || 'Producciones'} />
        <div className="set-pie">
          <div className="set-texto">
            {parrafos(fields.bajada).map((p) => <p className="bajada" key={p}>{p}</p>)}
            {t && <Creditos t={t} breve />}
          </div>
          <div className="set-salidas" data-contacto="">
            <a className={['boton', 'alta', conTilde(pedir)].filter(Boolean).join(' ')} href="#pedido">{pedir}</a>
            {directo.wa && <p>¿Es para esta semana? <a className="enlace" href={directo.href} data-wa="">{directo.texto}</a></p>}
            {email && emailVisible && <p>O por mail: <a className="enlace" href={`mailto:${email}`}>{email}</a></p>}
          </div>
        </div>
      </header>

      <Muestra trabajos={site.projects} arriba={t} />

      <PedidoForm {...destino(site)} bajada={fields.pedido} referencias={Object.fromEntries(site.projects.map((p) => [p.key, p.title]))} />

      {(fields.como || fields.presupuesto) && (
        <section className="como" aria-labelledby="como">
          <Titulo nivel="h2" id="como" texto={fields.presupuestoTitulo || 'Cómo se presupuesta'} />
          <div className="prosa">{fields.presupuesto && <p className="bajada">{fields.presupuesto}</p>}{parrafos(fields.como).map((p) => <p key={p}>{p}</p>)}</div>
        </section>
      )}
      <Colaboraciones trabajos={site.projects} />
      {/* Con una sola pregunta no hay lista: ya está contestada en el texto de arriba. */}
      {site.faqs.filter((f) => f.scope === 'producciones').length > 1 && <Preguntas site={site} de="producciones" />}
      <Ld nodo={{ '@context': 'https://schema.org', ...breadcrumbs(siteUrl(), [['Producciones', '/producciones/']]) }} />
    </Marco>
  );
}
