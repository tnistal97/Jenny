import type { Metadata } from 'next';
import Link from 'next/link';
import { Pantalla } from '@/components/panel/Pantalla';
import { enumerar } from '@/domain/mensajes';
import { telefonoLindo } from '@/lib/panel/consulta';
import { leerAjustes, pedirCarga } from '@/lib/panel/lectura';
import { mayuscula } from '@/lib/panel/palabras';
import { requireAdmin } from '@/server/auth';

export const metadata: Metadata = { title: 'Ajustes' };

export default async function Ajustes() {
  const { user } = await requireAdmin();
  await pedirCarga();
  const a = await leerAjustes();
  const prendidos = [a.modulos.agenda && 'agenda', a.modulos.calendarioPublico && 'calendario', a.modulos.testimonios && 'testimonios', a.modulos.instagram && 'Instagram'].filter((x): x is string => !!x);
  const filas: Array<[ruta: string, titulo: string, detalle: string, falta?: boolean]> = [
    // A dónde escriben las clientas lo cambia solo la dueña.
    ...(user.role === 'duena' ? [['contacto', 'Contacto', a.contacto.whatsapp ? `WhatsApp ${telefonoLindo(a.contacto.whatsapp)}` : 'Falta tu WhatsApp', !a.contacto.whatsapp] as [string, string, string, boolean]] : []),
    ['zona', 'Zona', [a.zona.neighborhood, a.zona.city].filter(Boolean).join(', ') || 'Falta la ciudad'],
    ['modulos', 'Qué está prendido', prendidos.length ? mayuscula(enumerar(prendidos)) : 'Agenda, testimonios e Instagram están apagados'],
    ['sitio', 'Google y aviso', a.sitio.indexable ? 'El sitio puede aparecer en Google' : 'El sitio no aparece en Google'],
    ['medicion', 'Estadísticas de Google', a.medicion.ga4Id || a.medicion.googleAdsId ? 'Con códigos de Google' : 'Sin códigos de Google'],
  ];
  return (
    <Pantalla titulo="Ajustes" volver={{ texto: 'Más', ruta: '/panel/mas/' }} bajada="Se aplican apenas los cambiás.">
      <ul className="filas">
        {filas.map(([ruta, titulo, detalle, falta]) => <li key={ruta}><Link className="fila" href={`/panel/mas/ajustes/${ruta}/`}><span className="cuerpo"><b>{titulo}</b><span className={falta ? 'falta' : undefined}>{detalle}</span></span></Link></li>)}
      </ul>
    </Pantalla>
  );
}
