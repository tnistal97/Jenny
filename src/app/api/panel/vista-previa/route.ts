// Prende o apaga la vista previa de los borradores y lleva a la página elegida.
//   GET /api/panel/vista-previa/?ruta=/portfolio/lila/      GET /api/panel/vista-previa/?salir=1&ruta=/
import { draftMode } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/auth';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pedida = searchParams.get('ruta') ?? '/';
  // Solo direcciones del propio sitio: nunca otro dominio ni «//otro».
  const ruta = /^\/(?![/\\])[\w/.-]*(\?[\w=&-]*)?$/.test(pedida) ? pedida : '/';
  const modo = await draftMode();
  if (searchParams.get('salir')) { modo.disable(); redirect(ruta); }
  if (!(await getSession())?.user.secondFactor) redirect('/panel/ingresar/');
  modo.enable();
  redirect(ruta);
}
