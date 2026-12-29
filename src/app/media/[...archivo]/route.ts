// GET /media/<carpeta>/<archivo> · las fotos que se cargan desde el panel. Pasan siempre por acá, sin una copia en el medio: al
// retirar una, su dirección da 404 en ese momento.
import { getSession } from '@/server/auth';
import { photoOfFile } from '@/server/fotos/gestion';
import { fileStore, isPublicFile } from '@/server/fotos/almacen';
import { hasDatabase } from '@/server/env';

const TIPO: Record<string, string> = { avif: 'image/avif', webp: 'image/webp', jpg: 'image/jpeg' };
const noEsta = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

export async function GET(_: Request, { params }: { params: Promise<{ archivo: string[] }> }) {
  const file = `publicas/${(await params).archivo.join('/')}`;
  const tipo = TIPO[file.split('.').at(-1) ?? ''];
  if (!hasDatabase() || !tipo || !isPublicFile(file)) return noEsta();
  // La base manda, no el archivo: si la foto se retiró, si alguien dijo que no o si se venció el plazo, la dirección no abre.
  // En el panel sí se ve, con la sesión abierta, y esa respuesta no se guarda en ningún lado.
  const foto = await photoOfFile(file);
  if (!foto || (!foto.showable && !(await getSession()))) return noEsta();
  const datos = await fileStore().read(file);
  if (!datos) return noEsta();
  if (!foto.showable) return new Response(datos, { headers: { 'content-type': tipo, 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
  // En el celular de la visita, un día.
  return new Response(datos, { headers: { 'content-type': tipo, 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=86400' } });
}
