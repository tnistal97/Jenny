// La página de un trabajo, como en la versión original: título, datos, créditos y las fotos en columnas. Suma los acercamientos
// de la misma toma y el visor a pantalla completa.
import type { Site, SiteProject } from '@/domain/sitio';
import { disclaimerOf, notasDe } from '@/domain/sitio';
import { formatMonth } from '@/lib/fechas';
import { Aparece } from './Aparece';
import { BotonEscribir } from './Boton';
import { Compartir } from './Compartir';
import { FotoVisor } from './Foto';
import { Volver } from './Iconos';
import { accionDeTrabajo, parrafos } from './navegacion';
import { Retrato } from './Retrato';
import { Tarjeta } from './Trabajos';

const OFICIO = { makeup: 'Makeup', hair: 'Hair', brows: 'Brows' } as const;
/** El rol, con las palabras de la versión original. Uno que escriba Jenny queda como lo escribió. */
const ROL: Record<string, string> = { Peinado: 'Hair', 'En la foto': 'Talent', Fotografía: 'Foto' };

/** Los que marcó Jenny y, después, los que siguen en su orden. */
function otros(site: Site, t: SiteProject): SiteProject[] {
  const lista = [...t.related.flatMap((r) => site.projects.find((p) => p.key === r.key) ?? []), ...site.projects.filter((p) => p !== t)];
  return [...new Set(lista)].slice(0, 3);
}

export function Ficha({ site, t, url }: { site: Site; t: SiteProject; url: string }) {
  const { accion, pedido } = accionDeTrabajo(site, t);
  const categoria = site.categories.find((c) => c.key === t.category?.key);
  const credito = `${t.crafts.map((c) => OFICIO[c]).join(' + ') || 'Makeup'} · Jenny Rojas`;
  const detalles = t.details.filter((d) => d.photo.views[d.view] && d.view !== 'completa');
  const notas = notasDe(t), siguen = otros(site, t);
  const aclara = disclaimerOf(t);
  const datos = [categoria && ['Tipo', categoria.name], t.date && ['Fecha', formatMonth(t.date)]].filter((d): d is [string, string] => !!d);
  return (
    <>
      <article className="ancho ficha">
        <header className="cima cima-linea">
          <nav className="migas" aria-label="Dónde estás"><ol><li><a href="/portfolio/">Portfolio</a></li>{categoria && <li><a href={categoria.path}>{categoria.name}</a></li>}<li aria-current="page">{t.title}</li></ol></nav>
          <h1>{t.title}</h1>
          {parrafos(t.description || t.summary).map((p) => <p className="bajada" key={p}>{p}</p>)}
        </header>
        <a className="enlace-flecha ficha-volver" href={categoria?.path ?? '/portfolio/'}><Volver />Volver a {categoria?.name ?? 'Portfolio'}</a>
        {datos.length > 0 && <dl className="ficha-datos">{datos.map(([k, v]) => <div key={k}><dt>{k}:</dt> <dd>{v}</dd></div>)}</dl>}
        <ul className="ficha-creditos">
          <li>{credito}</li>
          {t.credits.map((c) => <li key={c.role + c.name}>{ROL[c.role] ?? c.role} · {c.account ? <a href={`https://www.instagram.com/${c.account}/`}>@{c.account}</a> : c.name}</li>)}
        </ul>
        {aclara && <p className="menor">{aclara}</p>}
        {t.instagramUrl && <p><a className="enlace" href={t.instagramUrl}>Ver en Instagram ↗</a></p>}

        <div className="galeria">
          {t.photos.map((f, i) => (
            <FotoVisor key={f.photo.id} imagen={f} serie={t.key} epigrafe={f.caption || t.title} credito={credito}>
              <Retrato foto={f.photo} vista={f.view} sizes="(min-width: 64rem) 390px, (min-width: 40rem) 46vw, 92vw" velo="suave" prioridad={i === 0} pasaA={i === 0 ? t.key : undefined}>{f.caption && <span className="galeria-pie">{f.caption}</span>}</Retrato>
            </FotoVisor>
          ))}
          {detalles.map((d) => (
            <FotoVisor key={d.photo.id + d.view} imagen={d} serie={t.key} epigrafe={d.caption || t.title} credito={`Detalle de «${t.title}»`}>
              <Retrato foto={d.photo} vista={d.view} sizes="(min-width: 64rem) 390px, (min-width: 40rem) 46vw, 92vw" velo="suave" className="detalle">{d.caption && <span className="galeria-pie">{d.caption}</span>}</Retrato>
            </FotoVisor>
          ))}
        </div>

        {(t.story || notas.length > 0) && (
          <div className="ficha-relato">
            {parrafos(t.story).map((p) => <p key={p}>{p}</p>)}
            {notas.length > 0 && <dl>{notas.map((n) => <div key={n.trait + n.text}><dt>{n.trait}</dt><dd>{n.text}</dd></div>)}</dl>}
          </div>
        )}
        <p className="botones"><BotonEscribir accion={accion}>Quiero un look así</BotonEscribir>{pedido && <a className="enlace-flecha" href={pedido}>Es para una producción</a>}</p>
        <Compartir titulo={t.title} url={url} />
      </article>
      {siguen.length > 0 && (
        <section className="seccion crema" aria-labelledby="mas">
          <div className="ancho"><h2 className="etiqueta" id="mas">Más trabajos</h2><div className="tarjetas">{siguen.map((x, i) => <Aparece key={x.key} demora={i * 0.08}><Tarjeta t={x} nivel="h3" /></Aparece>)}</div></div>
        </section>
      )}
    </>
  );
}
