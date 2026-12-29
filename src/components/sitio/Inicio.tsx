// Las partes de Inicio, en el orden y con la forma de la versión original.
import type { Site } from '@/domain/sitio';
import { Aparece } from './Aparece';
import { BotonEscribir, BotonLinea, enlaceDe } from './Boton';
import { Corazon, Estrella, FlechaAfuera, Gema, Instagram, Pincel, TikTok, Tilde } from './Iconos';
import { type Accion, conCursiva, enDos, instagramUrl, parrafos, renglones, rutaDeServicio } from './navegacion';
import { Retrato } from './Retrato';

/** La foto elegida o, si no se puede mostrar, la del primer trabajo: la portada nunca queda sin foto mientras haya alguna. */
export const fotoDePortada = (site: Site) => site.pages.inicio.photos.portada ?? (site.projects[0] ? { photo: site.projects[0].cover.photo, view: 'completa', caption: '' } : null);

export function Portada({ site, escribir }: { site: Site; escribir: Accion }) {
  const { antetitulo, titulo, tituloCursiva, presentacion } = site.pages.inicio.fields;
  const foto = fotoDePortada(site), instagram = instagramUrl(site);
  const { tiktok, instagram: cuenta } = site.settings.contacto;
  return (
    <section className="portada" aria-labelledby="titulo">
      <div className={foto ? 'ancho portada-fila' : 'ancho portada-fila sin-foto'}>
        <div className="portada-texto">
          {antetitulo && <p className="etiqueta entra">{antetitulo}</p>}
          <h1 id="titulo"><span className="entra">{titulo || 'Jenny Rojas'}</span>{tituloCursiva && <> <em className="entra">{tituloCursiva}</em></>}</h1>
          {presentacion && <p className="portada-bajada entra">{presentacion}</p>}
          <p className="botones entra"><BotonEscribir accion={escribir} />{site.projects.length > 0 && <BotonLinea href="/portfolio/">Ver trabajos</BotonLinea>}</p>
          {instagram && (
            <p className="portada-redes entra">
              <a href={instagram}><Instagram /><span className="portada-cuenta">@{cuenta}</span></a>
              {tiktok && <a href={`https://www.tiktok.com/@${tiktok}`} aria-label="TikTok"><TikTok /></a>}
            </p>
          )}
        </div>
        {foto && <div className="portada-foto"><Retrato foto={foto.photo} vista={foto.view} sizes="(min-width: 80rem) 616px, (min-width: 64rem) 48vw, 96vw" velo="suave" prioridad /></div>}
      </div>
    </section>
  );
}

export function Filosofia({ site }: { site: Site }) {
  const { filosofia } = site.pages.inicio.fields;
  if (!filosofia) return null;
  return (
    <section className="filosofia crema" aria-labelledby="filosofia">
      <div className="ancho">
        <Aparece><h2 className="etiqueta" id="filosofia">Filosofía</h2><blockquote><p>{conCursiva(filosofia).map((t, i) => (t.cursiva ? <em key={i}>{t.texto}</em> : t.texto))}</p></blockquote></Aparece>
        <Aparece demora={0.1}><p className="firma">Jenny Rojas</p></Aparece>
      </div>
    </section>
  );
}

const ICONOS = [Estrella, Pincel, Gema, Corazon];
/** Quién es. En Inicio es una sección más; en su página, el título es el de la página y suma lo que haya escrito Jenny. */
export function SobreMi({ site, escribir, enPagina = false }: { site: Site; escribir: Accion; enPagina?: boolean }) {
  const { fields, photos } = site.pages['sobre-jenny'];
  const H = enPagina ? 'h1' : 'h2';
  const puntos = renglones(fields.puntos), datos = renglones(fields.datos).map(enDos).slice(0, 4);
  const texto = parrafos(fields.texto), manera = parrafos(fields.manera), formacion = parrafos(fields.formacion);
  if (texto.length === 0) return null;
  return (
    <section className={enPagina ? 'sobre sobre-pagina' : 'sobre'} id="sobre-mi" aria-labelledby="sobre-titulo">
      <span className="sobre-inicial" aria-hidden="true">J</span>
      <div className={photos.foto ? 'ancho sobre-fila' : 'ancho sobre-fila sin-foto'}>
        {photos.foto && <Aparece deCostado className="sobre-foto"><Retrato foto={photos.foto.photo} vista={photos.foto.view} sizes="(min-width: 64rem) 448px, 92vw" prioridad={enPagina} /></Aparece>}
        <div>
          <Aparece><p className="etiqueta">Sobre Jenny</p><H id="sobre-titulo">{fields.titulo || 'Jenny Rojas'}{fields.tituloCursiva && <><br /><em>{fields.tituloCursiva}</em></>}</H></Aparece>
          <div className="sobre-texto">{texto.map((p, i) => <Aparece key={p} demora={0.08 * i}><p>{p}</p></Aparece>)}</div>
          {enPagina && [[fields.maneraTitulo || 'Cómo trabajo', manera], ['Formación', formacion]].map(([t, ps]) => (ps!.length > 0 ? <div className="sobre-texto" key={String(t)}><h2 className="sobre-sub">{t}</h2>{(ps as string[]).map((p) => <p key={p}>{p}</p>)}</div> : null))}
          {puntos.length > 0 && <Aparece demora={0.08}><ul className="puntos">{puntos.map((p) => <li key={p}><i aria-hidden="true"><Tilde /></i>{p}</li>)}</ul></Aparece>}
          {datos.length > 0 && <Aparece demora={0.1}><dl className="datos">{datos.map(([k, v], i) => { const Icono = ICONOS[i]!; return <div key={k}><Icono /><dt>{k}</dt><dd>{v}</dd></div>; })}</dl></Aparece>}
          <Aparece demora={0.15}><p className="botones"><BotonEscribir accion={escribir} /></p></Aparece>
        </div>
      </div>
      {enPagina && photos.fotoTrabajo && <div className="ancho sobre-trabajando"><Retrato foto={photos.fotoTrabajo.photo} vista={photos.fotoTrabajo.view} sizes="(min-width: 80rem) 1184px, 92vw" /></div>}
    </section>
  );
}

/** Los servicios como índice: número, nombre grande y una línea. Cada fila lleva a su detalle. */
export function IndiceDeServicios({ site }: { site: Site }) {
  if (site.services.length === 0) return null;
  return (
    <section className="seccion-alta" id="servicios" aria-labelledby="servicios-titulo">
      <div className="ancho">
        <Aparece><h2 className="etiqueta" id="servicios-titulo">Servicios — índice</h2></Aparece>
        <ol className="indice">
          {site.services.map((s, i) => (
            <li key={s.key}><Aparece className="indice-fila">
              <span className="indice-numero" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <h3><a href={rutaDeServicio(s)}>{s.name}</a></h3>
              <p>{s.lead}</p>
            </Aparece></li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ConfianEnMi({ site }: { site: Site }) {
  const { clientasTitulo, clientas, clientasPie } = site.pages.inicio.fields;
  const nombres = renglones(clientas);
  if (nombres.length === 0) return null;
  return (
    <section className="confian" aria-labelledby="confian">
      <div className="ancho">
        <Aparece><p className="etiqueta">Confían en mí</p><h2 id="confian">{clientasTitulo || 'Confían en mí'}</h2></Aparece>
        <Aparece demora={0.1}><ul>{nombres.map((n) => <li key={n}>{n}</li>)}</ul></Aparece>
        {clientasPie && <Aparece demora={0.15}><p className="confian-pie">{clientasPie}</p></Aparece>}
      </div>
    </section>
  );
}

/** Comentarios de Instagram, tal cual los escribieron, y los testimonios que se carguen en el panel. Sin estrellas ni puntajes: no son reseñas y a Google no se le informan. */
export function Voces({ site }: { site: Site }) {
  const lista = [
    ...renglones(site.pages.inicio.fields.voces).map(enDos).filter(([, t]) => t).map(([quien, texto]) => ({ texto, quien, de: 'Instagram' })),
    ...site.testimonials.map((t) => ({ texto: t.text, quien: t.author, de: t.role })),
  ];
  if (lista.length === 0) return null;
  return (
    <section className="seccion-alta" id="testimonios" aria-labelledby="voces">
      <div className="ancho">
        <Aparece><h2 className="etiqueta" id="voces">Voces</h2></Aparece>
        <ul className="voces">{lista.map((v, i) => <li key={v.quien + v.texto}><Aparece demora={(i % 2) * 0.08}><figure><blockquote><p>“{v.texto}”</p></blockquote><figcaption className="etiqueta">{v.quien}{v.de && <span> · {v.de}</span>}</figcaption></figure></Aparece></li>)}</ul>
      </div>
    </section>
  );
}

/**
 * Seis fotos y la salida a Instagram. Van las publicaciones que Jenny elija en el panel; si no hay, las fotos de Inicio, y si tampoco,
 * los trabajos. Cada una lleva a su trabajo. El sitio no le pide nada a Instagram ni deja que siga a quien visita.
 */
export function MasTrabajos({ site }: { site: Site }) {
  const href = instagramUrl(site);
  const elegidas = [1, 2, 3, 4, 5, 6].flatMap((n) => site.pages.inicio.photos[`mosaico${n}`] ?? []);
  const imagenes = elegidas.length > 0 ? elegidas : site.projects.map((t) => ({ photo: t.cover.photo, view: t.cover.vertical }));
  const fotos = site.posts.length > 0 ? site.posts.map((p) => ({ key: p.id, imagen: p.image, href: p.url, nombre: p.caption || 'Publicación de Instagram' }))
    : imagenes.map((imagen) => { const t = site.projects.find((x) => x.photos.some((f) => f.photo.id === imagen.photo.id)); return { key: imagen.photo.id, imagen, href: t?.path ?? href ?? '/portfolio/', nombre: t?.title ?? 'Ver en Instagram' }; });
  if (!href || fotos.length === 0) return null;
  return (
    <section className="seccion crema" id="instagram" aria-labelledby="instagram-titulo">
      <div className="ancho">
        <div className="encabezado">
          <Aparece><p className="etiqueta">Más trabajos</p><h2 id="instagram-titulo">@{site.settings.contacto.instagram}</h2></Aparece>
          <Aparece demora={0.1}><BotonLinea href={href} icono={<FlechaAfuera />}>Ver más en Instagram</BotonLinea></Aparece>
        </div>
        <ul className="cuadricula">{fotos.slice(0, 6).map((f, i) => <li key={f.key}><Aparece demora={i * 0.05}><a href={f.href} aria-label={f.nombre}><Retrato foto={f.imagen.photo} vista={f.imagen.view} sizes="(min-width: 64rem) 190px, (min-width: 40rem) 30vw, 46vw" alt="" /></a></Aparece></li>)}</ul>
      </div>
    </section>
  );
}

export function Cierre({ site, escribir }: { site: Site; escribir: Accion }) {
  const { cierreEtiqueta, cierreTitulo, cierreCursiva } = site.pages.inicio.fields;
  const instagram = instagramUrl(site);
  return (
    <section className="cierre" aria-labelledby="cierre">
      <div className="ancho">
        <Aparece>
          {cierreEtiqueta && <p className="etiqueta">{cierreEtiqueta}</p>}
          <h2 id="cierre">{cierreTitulo || 'Escribime'}{cierreCursiva && <> <em>{cierreCursiva}</em></>}</h2>
          <p className="cierre-salidas"><a {...enlaceDe(escribir)}>Escribime</a>{instagram && <a href={instagram}>@{site.settings.contacto.instagram}</a>}</p>
        </Aparece>
      </div>
    </section>
  );
}
