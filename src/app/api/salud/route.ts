// GET /api/salud/ · dice si la aplicación y la base responden, y si el contenido ya se maneja desde el panel. Lo miran el control de
// salud y la publicación, desde adentro del servidor: nginx no la deja ver desde internet.
import { hasDocuments } from '@/server/documentos';
import { hasDatabase } from '@/server/env';

export const dynamic = 'force-dynamic';
const ESPERA_MS = 8_000;

export async function GET() {
  const headers = { 'cache-control': 'no-store' };
  if (!hasDatabase()) return Response.json({ ok: true, base: 'sin configurar', contenido: 'repositorio' }, { headers });
  const contenido = await Promise.race([
    hasDocuments().then((hay) => (hay ? 'panel' : 'repositorio'), () => null),
    new Promise<null>((r) => { setTimeout(() => r(null), ESPERA_MS).unref(); }),
  ]);
  return contenido
    ? Response.json({ ok: true, base: 'responde', contenido }, { headers })
    : Response.json({ ok: false, base: 'no responde' }, { status: 503, headers });
}
