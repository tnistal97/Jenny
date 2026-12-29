import type { Metadata } from 'next';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral, parrafos } from '@/components/sitio/navegacion';
import { privacyText } from '@/domain/privacidad';
import { deliveryMode } from '@/server/entrega';
import { getSite } from '@/server/sitio';
import { metadatosDePagina } from '../comun';

export const generateMetadata = (): Promise<Metadata> => metadatosDePagina('privacidad');

/** Cada párrafo empieza con su tema, hasta el primer punto. */
const conTema = (p: string) => { const i = p.indexOf('. ') + 1; return i > 0 && i < 60 ? <><strong>{p.slice(0, i)}</strong>{p.slice(i)}</> : p; };

export default async function Privacidad() {
  const site = await getSite();
  const { fields } = site.pages.privacidad;
  return (
    <Marco site={site} ruta="/privacidad/" escribir={escribirle(site, mensajeGeneral('privacidad'))}>
      <div className="ancho privacidad">
        <header className="cima"><h1>{fields.titulo || 'Privacidad'}</h1></header>
        <div className="prosa">{[...parrafos(fields.texto), ...privacyText(site, deliveryMode())].map((p) => <p key={p}>{conTema(p)}</p>)}</div>
      </div>
    </Marco>
  );
}
