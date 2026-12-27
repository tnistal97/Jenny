// Las direcciones de las fotos del sitio anterior. Cada una lleva al trabajo donde está hoy; si ese trabajo todavía no se
// puede mostrar, al portfolio, con una redirección temporal: el día que tenga permiso, vuelve a su lugar.
import { fotosViejas } from '@/lib/redirecciones';
import { getSite } from '@/server/sitio';

export const dynamic = 'force-static';
export const dynamicParams = true;
export const generateStaticParams = () => Object.keys(fotosViejas).map((r) => ({ ruta: r.split('/').slice(2) }));

export async function GET(_: Request, { params }: { params: Promise<{ ruta: string[] }> }) {
  const clave = fotosViejas[`/images/${(await params).ruta.join('/')}`];
  if (clave === undefined) return new Response('No existe.', { status: 404 });
  const trabajo = (await getSite()).projects.find((p) => p.key === clave);
  return new Response(null, { status: trabajo ? 308 : 307, headers: { location: trabajo?.path ?? '/portfolio/' } });
}
