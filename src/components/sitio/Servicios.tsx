// Qué se le puede pedir. En Inicio abre con quien mira: «para vos». Un servicio sin página propia lleva a su lugar en /servicios/.
import type { CSSProperties } from 'react';
import { priceLine } from '@/domain/contenido';
import type { Site } from '@/domain/sitio';
import { cara, plano } from '@/lib/encuadre';
import { cifra, conTilde, medir } from '@/lib/letra';
import { PieDeFoto } from './Creditos';
import { Cuadro } from './Cuadro';
import { Palabra } from './Letra';
import { escribirle } from './navegacion';

const clase = (nombre: string) => ['alta', conTilde(nombre)].filter(Boolean).join(' ');
/** De qué trabajo es una foto: al lado de «Peinado», una foto tiene que decir quién hizo el pelo. */
const deQuien = (site: Site, foto: { id: string }) => site.projects.find((p) => p.photos.some((f) => f.photo.id === foto.id));

export function ParaVos({ site }: { site: Site }) {
  if (site.services.length === 0) return null;
  const foto = site.services.find((s) => s.photo)?.photo?.photo;
  const t = foto && deQuien(site, foto);
  return (
    <section className="para-vos" aria-labelledby="servicios">
      <h2 id="servicios" className="oculto">Para vos: {site.services.map((s) => s.name.toLowerCase()).join(', ')}</h2>
      <div className={foto ? 'vos-fila' : 'vos-fila sin-foto'} aria-hidden="true">
        {foto && <Cuadro ancho={plano(foto, 1.5)} celular={cara(foto, 1, 420, 2.3)} vw={36} hasta={504} vwCel={50} />}
        <p className="vos-palabra"><span className="nexo">para</span><Palabra texto="Vos" /></p>
      </div>
      {t && <p className="vos-pie menor"><PieDeFoto t={t} /></p>}
      <ul className="servicios">
        {site.services.map((s) => (
          <li key={s.key}>
            <h3><a className={clase(s.name)} href={s.path ?? `/servicios/#${s.key}`}>{s.name}</a></h3>
            <p>{s.lead}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** En /servicios/: cada uno con de qué depende el valor y su consulta. Sin foto, su nombre ocupa el lugar de la foto. */
export function ListaDeServicios({ site }: { site: Site }) {
  return (
    <div className="lista-servicios">
      {site.services.map((s, i) => {
        const accion = escribirle(site, s.whatsapp, { servicio: s.key });
        const t = s.photo && deQuien(site, s.photo.photo);
        const v = s.photo && cara(s.photo.photo, 1, 380, s.craft === 'brows' ? 1.3 : 2.2);
        return (
          <section key={s.key} id={s.key} className={v ? 'uno' : 'uno sin-foto'} aria-labelledby={`t-${s.key}`}>
            {v && <figure className="uno-foto"><Cuadro ancho={v} vw={34} hasta={480} prioridad={i === 0} />{t && <figcaption><PieDeFoto t={t} /></figcaption>}</figure>}
            <div className="uno-texto" style={{ '--k': cifra(medir(s.name).k) } as CSSProperties}>
              <h2 id={`t-${s.key}`}>{s.path ? <a className={clase(s.name)} href={s.path}>{s.name}</a> : <span className={clase(s.name)}>{s.name}</span>}</h2>
              <div className="uno-dice">
                <p className="bajada">{s.lead}</p>
                {(priceLine(s) || s.priceText) && <p className="menor">{priceLine(s) && <strong>{priceLine(s)} </strong>}{s.priceText}</p>}
                <p className="uno-salidas">
                  {s.path && <a className="enlace" href={s.path}>Ver más de {s.name.toLowerCase()}</a>}
                  <a className="enlace" href={accion.href} {...(accion.wa ? { 'data-wa': '' } : {})}>Consultar por {s.name.toLowerCase()}</a>
                </p>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
