// Quién es. Con su retrato, si hay uno; sin él, la página es su nombre y su texto: ninguna foto de otra persona ocupa ese
// lugar, porque parecería que es ella. Cierra con sus trabajos, que es lo que mejor la cuenta.
import type { Metadata } from 'next';
import { Cuadro } from '@/components/sitio/Cuadro';
import { Titulo } from '@/components/sitio/Letra';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral, parrafos } from '@/components/sitio/navegacion';
import { Obras } from '@/components/sitio/Obra';
import { Plancha } from '@/components/sitio/Plancha';
import { cara, encuadre, plano } from '@/lib/encuadre';
import { profileLd } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';
import { Ld, metadatosDePagina } from '../comun';

export async function generateMetadata(): Promise<Metadata> { return metadatosDePagina('sobre-jenny', (await getSite()).pages['sobre-jenny'].photos.foto?.photo); }

export default async function SobreJenny() {
  const site = await getSite();
  const { fields, photos } = site.pages['sobre-jenny'];
  const { foto: retrato, fotoTrabajo } = photos;
  const trabajando = fotoTrabajo && encuadre(fotoTrabajo.photo, fotoTrabajo.view);
  const [primero, ...resto] = parrafos(fields.texto);
  const escribir = escribirle(site, mensajeGeneral(site, 'sobre-jenny'));
  const trabajos = site.projects.slice(0, 8);
  const texto = (t: string[]) => t.map((p) => <p key={p}>{p}</p>);
  return (
    <Marco site={site} ruta="/sobre-jenny/" escribir={escribir}>
      <div className={retrato ? 'sobre' : 'sobre sin-foto'}>
        <Titulo texto={fields.titulo || 'Jenny Rojas'} className="de-jenny" />
        {retrato && <figure className="sobre-retrato"><Cuadro ancho={encuadre(retrato.photo, retrato.view)} celular={plano(retrato.photo, 0.8)} vw={44} prioridad /></figure>}
        <div className="sobre-texto prosa">
          {primero && <p className="lead">{primero}</p>}
          {texto(resto)}
          {fields.manera && <>{fields.maneraTitulo && <h2>{fields.maneraTitulo}</h2>}{texto(parrafos(fields.manera))}</>}
          {fields.formacion && <><h2>Formación</h2>{texto(parrafos(fields.formacion))}</>}
          {site.preview && !retrato && <aside className="falta"><p><strong>Nota para Jenny</strong></p><p>Esta página la tenés que contar vos: cómo empezaste, qué te gusta hacer y una foto tuya. Hasta que esté, no se le muestra a Google.</p></aside>}
          {trabajos.length > 0
            ? <p className="salidas"><a className="boton alta" href="/portfolio/">Ver los trabajos</a><a className="enlace" href="/producciones/">Para una producción</a></p>
            : <p className="salidas" data-contacto=""><a className="boton alta" href={escribir.href} {...(escribir.wa ? { 'data-wa': '' } : {})}>{escribir.texto}</a><a className="enlace" href="/producciones/">Para una producción</a></p>}
        </div>
        {trabajando && <figure className="sobre-trabajo" style={{ maxWidth: `${trabajando.tope}px` }}><Cuadro ancho={trabajando} vw={80} /></figure>}
      </div>
      {trabajos.length > 0 && (
        <section className="sobre-trabajos" aria-labelledby="sus-trabajos">
          <h2 id="sus-trabajos" className="oculto">Sus trabajos</h2>
          {trabajos.length > 3 ? <Plancha piezas={trabajos.map((t) => ({ t, v: cara(t.cover.photo, 0.8, 230, 1.75) }))} enFila /> : <Obras trabajos={trabajos.slice(0, 1)} nivel="h3" />}
        </section>
      )}
      <Ld nodo={profileLd(site, siteUrl())} />
    </Marco>
  );
}
