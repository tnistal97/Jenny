import type { Metadata } from 'next';
import Link from 'next/link';
import { Pantalla } from '@/components/panel/Pantalla';
import { PAGE_KEYS, PAGES } from '@/domain/paginas';
import { pedirCarga } from '@/lib/panel/lectura';
import { situacion } from '@/lib/panel/palabras';
import { requireAdmin } from '@/server/auth';
import { listDocuments } from '@/server/documentos';

export const metadata: Metadata = { title: 'Textos' };

export default async function Textos() {
  await requireAdmin();
  await pedirCarga();
  const guardadas = new Map((await listDocuments('pagina')).map((d) => [d.key, d]));
  return (
    <Pantalla titulo="Textos" volver={{ texto: 'Más', ruta: '/panel/mas/' }} bajada="Una pantalla por página del sitio. Cambiás palabras y fotos; el diseño se acomoda solo.">
      <ul className="filas">
        {PAGE_KEYS.map((clave) => {
          const d = guardadas.get(clave);
          const estado = d && situacion(d);
          return (
            <li key={clave}><Link className="fila" href={`/panel/mas/textos/${clave}/`}><span className="cuerpo">
              <b>{PAGES[clave].label}</b>
              <span>{PAGES[clave].purpose}</span>
              {estado !== 'publicado' && <small className="estado">{estado === 'con_cambios' ? 'Con cambios sin publicar' : 'Sin publicar'}</small>}
            </span></Link></li>
          );
        })}
      </ul>
    </Pantalla>
  );
}
