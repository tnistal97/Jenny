// POST /api/eventos/ · una señal de contacto, sin datos personales. Llega con sendBeacon: siempre responde 204.
import { panelReady } from '@/server/env';
import { recordEvent, siteEventSchema } from '@/server/eventos';
import { hashIp, isSameOrigin, readJson } from '@/server/peticion';

export async function POST(request: Request) {
  const listo = new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
  if (!panelReady() || !isSameOrigin(request.headers)) return listo;
  const cuerpo = await readJson(request, 4_000);
  const parsed = siteEventSchema.safeParse(cuerpo.ok ? cuerpo.data : null);
  if (!parsed.success) return listo;
  try { await recordEvent(parsed.data, hashIp(request.headers)); } catch (error) { console.error('[eventos]', (error as Error).name); }
  return listo;
}
