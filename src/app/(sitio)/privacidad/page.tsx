import type { Metadata } from 'next';
import { Titulo } from '@/components/sitio/Letra';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral, parrafos } from '@/components/sitio/navegacion';
import { privacyText } from '@/domain/privacidad';
import { deliveryMode } from '@/server/entrega';
import { getSite } from '@/server/sitio';
import { enPapel, metadatosDePagina } from '../comun';

export const viewport = enPapel;
export const generateMetadata = (): Promise<Metadata> => metadatosDePagina('privacidad');

/** Cada párrafo empieza con su tema, hasta el primer punto. */
const conTema = (p: string) => { const i = p.indexOf('. ') + 1; return i > 0 && i < 60 ? <><strong>{p.slice(0, i)}</strong>{p.slice(i)}</> : p; };

export default async function Privacidad() {
  const site = await getSite();
  const { fields } = site.pages.privacidad;
  return (
    <Marco site={site} ruta="/privacidad/" escribir={escribirle(site, mensajeGeneral(site, 'privacidad'))} fondo="papel">
      <div className="privacidad">
        <Titulo texto={fields.titulo || 'Privacidad'} />
        <div className="prosa">{[...parrafos(fields.texto), ...privacyText(site, deliveryMode())].map((p) => <p key={p}>{conTema(p)}</p>)}</div>
      </div>
    </Marco>
  );
}
