// GET /media/<carpeta>/<archivo> · las fotos que se cargan desde el panel. La red las guarda; al retirar una,
// se purga su etiqueta y la dirección pasa a dar 404.
import { getSession } from '@/server/auth';
import { photoOfFile, photoTag } from '@/server/fotos/gestion';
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
  return new Response(datos, {
    headers: {
      'content-type': tipo, 'x-content-type-options': 'nosniff',
      // En el celular de la visita, un día; en la red de Netlify, un año o hasta que se purgue.
      'cache-control': 'public, max-age=86400', 'netlify-cdn-cache-control': 'public, durable, max-age=31536000', 'netlify-cache-tag': photoTag(foto.id),
    },
  });
}
