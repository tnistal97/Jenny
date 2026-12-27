// La ficha: el maquillaje primero. Un primer plano de la cara y, al lado, qué se hizo en cada parte; después las fotos
// enteras, los acercamientos y a dónde seguir. Todo sale de los datos: lo que no está cargado no aparece.
import type { CSSProperties } from 'react';
import type { Site, SiteProject } from '@/domain/sitio';
import { fila } from '@/lib/cartel';
import { cara, encuadre, notasDe, parecido } from '@/lib/encuadre';
import { formatMonth } from '@/lib/fechas';
import { conTilde } from '@/lib/letra';
import { Compartir } from './Compartir';
import { Creditos, oficioDe } from './Creditos';
import { Cuadro, nombreDeFoto } from './Cuadro';
import { FotoVisor } from './Foto';
import { EntradaDeCartel } from './Marco';
import { enlaceDe, Mensaje } from './Mensaje';
import { accionDeTrabajo, parrafos } from './navegacion';
import { Obra } from './Obra';
import { Tono } from './Plancha';
import { Tira } from './Tira';

const siguiente = (site: Site, t: SiteProject) => { const i = site.projects.indexOf(t); return site.projects.length > 1 ? site.projects[(i + 1) % site.projects.length] : undefined; };
/** Los que Jenny marcó como parecidos, con su motivo. */
const parecidos = (site: Site, t: SiteProject) => t.related.flatMap((r) => { const p = site.projects.find((x) => x.key === r.key); return p ? [{ t: p, motivo: r.reason }] : []; });

export function Ficha({ site, t, url }: { site: Site; t: SiteProject; url: string }) {
  const portada = t.photos.find((f) => f.photo.id === t.cover.photo.id)!;
  const primer = cara(portada.photo, 0.8, 600, 2);
  const credito = `${oficioDe(t)}: Jenny Rojas`;
  const notas = notasDe(t);
  // Un acercamiento sin recorte propio mostraría la foto entera otra vez, y el de la cara ya abre la página.
  const detalles = t.details.filter((d) => d.photo.views[d.view] && d.view !== 'completa').map((d) => ({ d, v: encuadre(d.photo, d.view) })).filter(({ v }) => parecido(v, primer) < 0.4);
  // Si la foto ya es un primer plano, entera sería la misma otra vez: se ve en el visor.
  const enteras = t.photos.filter((f) => parecido(encuadre(f.photo, f.view), primer) < 0.6);
  const sigue = siguiente(site, t);
  const comparar = parecidos(site, t).filter((x) => x.t.key !== sigue?.key).slice(0, 4);
  const { mensaje, accion, otra } = accionDeTrabajo(site, t);
  // La descripción cuenta lo mismo que las notas: con ellas a la vista, espera a que Jenny sume su relato.
  const relato = t.story || notas.length === 0 ? [...parrafos(t.story), ...parrafos(t.description)] : [];
  const mes = t.date && formatMonth(t.date).replace(/^./, (l) => l.toUpperCase());
  return (
    <>
      <article className="ficha">
        <div className="ficha-abre">
          <FotoVisor className="ficha-cara" style={nombreDeFoto(t.key)} imagen={portada} serie={t.key} epigrafe={portada.caption || t.title} credito={credito}><Cuadro ancho={primer} vw={46} prioridad /></FotoVisor>
          <div className="ficha-texto">
            <h1 className={['alta', 'ficha-titulo', conTilde(t.title)].filter(Boolean).join(' ')}>{t.title}</h1>
            {t.summary && <p className="bajada">{t.summary}</p>}
            {notas.length > 0 && (
              <dl className="notas">
                {notas.map((n) => {
                  const [que = '', ...cuando] = n.trait.split(/,\s*/);
                  return <div key={n.trait + n.text}><dt><Tono color={n.tone} /><span className={['alta', conTilde(que)].filter(Boolean).join(' ')}>{que}</span>{cuando.length > 0 && <span className="nexo">{cuando.join(', ')}</span>}</dt><dd>{n.text}</dd></div>;
                })}
              </dl>
            )}
            {notas.some((n) => n.tone) && <p className="menor">Los colores están medidos en la foto.</p>}
            <Creditos t={t} />
            <p className="ficha-accion" data-contacto="">
              <a className={['boton', 'alta', conTilde(accion.texto)].filter(Boolean).join(' ')} {...enlaceDe(accion)}>{accion.texto}</a>
              {otra && <a className="enlace" {...enlaceDe(otra)}>{otra.texto}</a>}
            </p>
          </div>
        </div>

        <Tira fotos={enteras} serie={t.key} titulo={t.title} credito={credito} />

        <div className="ficha-cerca">
          {detalles.length > 0 && (
            <ul className="detalles" aria-label="De cerca">
              {detalles.map(({ d, v }) => (
                <li key={d.photo.id + d.view} style={{ '--tope': `${v.tope}px`, '--r': v.forma } as CSSProperties}>
                  <FotoVisor imagen={d} serie={t.key} epigrafe={d.caption || t.title} credito={`Detalle de «${t.title}»`}><Cuadro ancho={v} vw={30} vwCel={94} /></FotoVisor>
                  {d.caption && <p>{d.caption}</p>}
                </li>
              ))}
            </ul>
          )}
          <div className="ficha-relato prosa">
            {relato.map((p) => <p key={p}>{p}</p>)}
            {(mes || t.instagramUrl) && <p className="menor">{mes && `${mes}.`}{t.instagramUrl && <> <a className="enlace" href={t.instagramUrl}>Verlo en Instagram</a></>}</p>}
            <Compartir titulo={t.title} url={url} />
          </div>
        </div>
      </article>

      <Mensaje mensaje={mensaje} accion={accion} otra={otra} />

      {sigue && (
        <section className="proximo" aria-labelledby="proximo">
          <h2 id="proximo" className="proximo-titulo">El siguiente</h2>
          <Obra f={fila(sigue, 1)} nivel="h3" />
        </section>
      )}
      {/* Los parecidos que marcó Jenny, con su motivo en chico, y la vuelta a la lista. */}
      <nav className="seguir" aria-label="Seguir mirando">
        <ul className="cartel">
          {comparar.map((x) => <li key={x.t.key}><a className="entrada" href={x.t.path}><span className="nexo nexo-largo">{x.motivo}</span> <span className={['alta', 'entrada-palabra', conTilde(x.t.word)].filter(Boolean).join(' ')}>{x.t.word}</span></a></li>)}
          <li><EntradaDeCartel e={{ nexo: ['volvé', 'a los'], palabra: 'Trabajos', href: `/portfolio/#${t.key}` }} /></li>
        </ul>
      </nav>
    </>
  );
}
