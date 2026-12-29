// Los trabajos, en las dos formas de la versión original: la pieza con el nombre sobre la foto y la tarjeta con el texto debajo.
import type { CSSProperties } from 'react';
import type { Site, SiteCategory, SiteProject } from '@/domain/sitio';
import { formatMonth } from '@/lib/fechas';
import { Aparece } from './Aparece';
import { EnlaceFlecha } from './Boton';
import { Flecha } from './Iconos';
import { Retrato } from './Retrato';

/** «Editorial · junio de 2026». El mes, solo si consta. */
export const datosDe = (t: SiteProject) => [t.category?.name, t.date && formatMonth(t.date)].filter(Boolean).join(' · ');

export function Pieza({ t, forma, grande = false, sizes }: { t: SiteProject; forma: string; grande?: boolean; sizes: string }) {
  return (
    <a className={grande ? 'pieza pieza-grande' : 'pieza'} href={t.path} style={{ '--forma': forma } as CSSProperties}>
      <Retrato foto={t.cover.photo} vista={grande ? t.cover.horizontal : t.cover.vertical} sizes={sizes} velo="fuerte" pasaA={t.key} />
      <div className="pieza-texto">
        {t.category && <span className="etiqueta">{t.category.name}</span>}
        <h3>{t.title}</h3>
        {t.summary && <span className="pieza-resumen">{t.summary}</span>}
      </div>
    </a>
  );
}

export function Tarjeta({ t, nivel: H = 'h2' }: { t: SiteProject; nivel?: 'h2' | 'h3' }) {
  return (
    <a className="tarjeta" href={t.path}>
      <Retrato foto={t.cover.photo} vista={t.cover.vertical} sizes="(min-width: 64rem) 390px, (min-width: 40rem) 46vw, 92vw" pasaA={t.key} />
      {datosDe(t) && <span className="etiqueta">{datosDe(t)}</span>}
      <H>{t.title}</H>
      {t.summary && <span className="tarjeta-resumen">{t.summary}</span>}
    </a>
  );
}

/** Una categoría del portfolio, con la foto de su primer trabajo. */
export function Categoria({ site, c, prioridad }: { site: Site; c: SiteCategory; prioridad: boolean }) {
  const t = site.projects.find((p) => p.key === c.projects[0])!;
  return (
    <a className="pieza categoria" href={c.path}>
      <Retrato foto={t.cover.photo} vista={t.cover.vertical} sizes="(min-width: 64rem) 390px, (min-width: 40rem) 46vw, 92vw" velo="fuerte" prioridad={prioridad} alt="" />
      <div className="pieza-texto">
        <span className="etiqueta">{c.projects.length} {c.projects.length === 1 ? 'trabajo' : 'trabajos'}</span>
        <h2>{c.name}</h2>
        {c.description && <span className="categoria-dice">{c.description}</span>}
        <span className="enlace-flecha">Ver trabajos<Flecha /></span>
      </div>
    </a>
  );
}

/** Las pestañas del portfolio. Cada una es una página: tiene su dirección y Atrás funciona. */
export const Categorias = ({ site, actual }: { site: Site; actual?: string }) => (
  <nav className="filtros" aria-label="Categorías">
    <ul>
      <li><a href="/portfolio/" aria-current={actual ? undefined : 'page'}>Todas</a></li>
      {site.categories.map((c) => <li key={c.key}><a href={c.path} aria-current={c.key === actual ? 'page' : undefined}>{c.name}</a></li>)}
    </ul>
  </nav>
);

/** En Inicio: una grande, una mediana y tres más. */
export function TrabajosDeInicio({ site }: { site: Site }) {
  const lista = [...site.projects.filter((p) => p.featured), ...site.projects.filter((p) => !p.featured)].slice(0, 5);
  if (lista.length === 0) return null;
  const [primera, segunda, ...otras] = lista;
  return (
    <section className="seccion crema" id="portfolio" aria-labelledby="trabajos-titulo">
      <div className="ancho">
        <div className="encabezado">
          <Aparece><p className="etiqueta">Trabajos</p><h2 id="trabajos-titulo">{site.pages.inicio.fields.trabajosTitulo || 'Trabajos'}</h2></Aparece>
          <Aparece demora={0.1}><EnlaceFlecha href="/portfolio/">Ver todos los trabajos</EnlaceFlecha></Aparece>
        </div>
        <div className="mosaico-arriba">
          <Aparece><Pieza t={primera!} forma="4 / 3" grande sizes="(min-width: 64rem) 690px, 92vw" /></Aparece>
          {segunda && <Aparece demora={0.1}><Pieza t={segunda} forma="4 / 3" sizes="(min-width: 64rem) 490px, 92vw" /></Aparece>}
        </div>
        {otras.length > 0 && <div className="mosaico-abajo">{otras.map((t, i) => <Aparece key={t.key} demora={i * 0.08}><Pieza t={t} forma="4 / 5" sizes="(min-width: 64rem) 390px, (min-width: 40rem) 46vw, 92vw" /></Aparece>)}</div>}
        {site.categories.length > 1 && (
          <Aparece demora={0.1} className="explora">
            <span className="etiqueta">Explorá</span>
            <ul>{site.categories.map((c) => <li key={c.key}><a className="pastilla" href={c.path}>{c.name}</a></li>)}</ul>
          </Aparece>
        )}
      </div>
    </section>
  );
}
