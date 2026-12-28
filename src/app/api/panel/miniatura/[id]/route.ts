// GET /api/panel/miniatura/<foto>/ · Una foto retirada, chica y solo para el panel: sus archivos públicos ya no existen,
// y sin verla no se sabe cuál es.
import { requireAdminApi } from '@/server/auth';
import { thumbnailOf } from '@/server/fotos/gestion';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acceso = await requireAdminApi(request);
  if (!acceso.ok) return acceso.response;
  const datos = await thumbnailOf((await params).id);
  if (!datos) return new Response(null, { status: 404, headers: { 'cache-control': 'private, no-store' } });
  return new Response(new Uint8Array(datos), { headers: { 'content-type': 'image/webp', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'cache-control': 'private, max-age=3600' } });
}
