// GET /api/disponibilidad/?mes=2027-03 · qué días se pueden consultar. Con el calendario apagado, 404.
import { panelReady } from '@/server/env';
import { publicAvailability } from '@/server/agenda';

export async function GET(request: Request) {
  const mes = new URL(request.url).searchParams.get('mes') ?? '';
  if (!panelReady() || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(mes)) return Response.json({ ok: false }, { status: 404 });
  const datos = await publicAvailability(mes).catch(() => undefined);
  if (datos === undefined) return Response.json({ ok: false }, { status: 503, headers: { 'cache-control': 'no-store' } });
  return datos ? Response.json({ ok: true, ...datos }, { headers: { 'cache-control': 'public, max-age=60' } }) : Response.json({ ok: false }, { status: 404 });
}
