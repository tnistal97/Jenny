import type { Metadata } from 'next';
import { EnlaceFlecha } from '@/components/sitio/Boton';
import { ConsultaForm } from '@/components/sitio/ConsultaForm';
import { Disponibilidad } from '@/components/sitio/Disponibilidad';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, instagramUrl, mensajeGeneral } from '@/components/sitio/navegacion';
import { phoneText } from '@/domain/pedidos';
import { breadcrumbs } from '@/lib/seo';
import { panelReady, siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';
import { destino, Ld, metadatosDePagina } from '../comun';

export const generateMetadata = (): Promise<Metadata> => metadatosDePagina('contacto');

export default async function Contacto() {
  const site = await getSite();
  const { fields } = site.pages.contacto;
  const { produccionesTitulo, producciones } = site.pages.inicio.fields;
  const { zona, modulos, contacto } = site.settings;
  const instagram = instagramUrl(site);
  const pedir = site.pages.producciones.fields.pedidoTitulo || 'Pedí presupuesto';
  const wa = escribirle(site, mensajeGeneral('contacto'));
  const datos: Array<[string, React.ReactNode]> = [
    // El número, escrito: una productora lo copia a la hoja de llamado o se lo pasa a otra persona.
    ...(contacto.whatsapp ? [['WhatsApp', <a key="w" className="enlace" href={wa.href} data-wa="">{phoneText(contacto.whatsapp)}</a>] as [string, React.ReactNode]] : []),
    ...(zona.neighborhood || zona.mode ? [['Dónde', [zona.address, zona.neighborhood, zona.city, zona.mode].filter(Boolean).join('. ')] as [string, string]] : []),
    ...(contacto.responseTime ? [['Cuándo responde', contacto.responseTime] as [string, string]] : []),
    ...(contacto.email && contacto.emailVisible ? [['Mail', <a key="m" className="enlace" href={`mailto:${contacto.email}`}>{contacto.email}</a>] as [string, React.ReactNode]] : []),
    ...(instagram ? [['Instagram', <a key="i" className="enlace" href={instagram}>@{contacto.instagram}</a>] as [string, React.ReactNode]] : []),
  ];
  return (
    <Marco site={site} ruta="/contacto/" escribir={wa}>
      <div className="ancho contacto">
        <div>
          <ConsultaForm {...destino(site)} referencias={Object.fromEntries(site.projects.map((p) => [p.key, p.title]))} pagina="contacto" titulo={fields.titulo ?? 'Contacto'} bajada={fields.bajada} nivel="h1" />
          {/* El calendario viene apagado. Muestra días, nunca con quién ni dónde trabaja. Elegir uno completa la frase de arriba. */}
          {modulos.agenda && modulos.calendarioPublico && panelReady() && <Disponibilidad campo="consulta-fecha" />}
        </div>
        <aside aria-label="Otras maneras">
          {datos.length > 0 && <dl className="detalles">{datos.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          <div className="contacto-produccion"><h2>{produccionesTitulo || 'Para una producción'}</h2>{producciones && <p>{producciones}</p>}<p><EnlaceFlecha href="/producciones/#pedido">{pedir}</EnlaceFlecha></p></div>
        </aside>
      </div>
      <Ld nodo={{ '@context': 'https://schema.org', ...breadcrumbs(siteUrl(), [['Contacto', '/contacto/']]) }} />
    </Marco>
  );
}
