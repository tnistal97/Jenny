import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env, onNetlify } from './env';

// Netlify escribe la IP real en su propia cabecera y no deja que la mande la visita. En un servidor propio,
// el único que llega a la aplicación es nginx, que escribe X-Real-IP él mismo.
export const clientIp = (headers: Headers) => headers.get(onNetlify() ? 'x-nf-client-connection-ip' : 'x-real-ip')?.trim() || 'local';

/**
 * Con IPv6 una sola casa tiene millones de direcciones, todas con el mismo comienzo: para contar intentos vale su red (/64).
 */
export function network(ip: string): string {
  if (!ip.includes(':')) return ip;
  const comoIpv4 = /::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (comoIpv4) return comoIpv4[1]!;
  const [antes = '', despues] = ip.split('%')[0]!.split('::');
  const [a, b] = [antes.split(':').filter(Boolean), (despues ?? '').split(':').filter(Boolean)];
  const grupos = despues === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return grupos.slice(0, 4).map((g) => (Number.parseInt(g, 16) || 0).toString(16)).join(':');
}

/** Huella de la conexión que cambia cada día: sirve para limitar abusos y no permite reconstruir la dirección. */
export function hashIp(headers: Headers, now = new Date()): string {
  return createHmac('sha256', env().APP_SECRET).update(`${now.toISOString().slice(0, 10)}|${network(clientIp(headers))}`).digest('base64url').slice(0, 22);
}

/** La clave de la tarea diaria sale del secreto de la aplicación: no hay otra que guardar. */
export function isTaskKey(authorization: string | null): boolean {
  const esperada = Buffer.from(`Bearer ${createHmac('sha256', env().APP_SECRET).update('tarea-diaria').digest('base64url')}`);
  const recibida = Buffer.from(authorization ?? '');
  return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
}

/** Un formulario del sitio solo puede enviarse desde el sitio. */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get('origin');
  if (!origin) return headers.get('sec-fetch-site') === 'same-origin';
  try {
    return new URL(origin).host === (headers.get('x-forwarded-host') ?? headers.get('host'));
  } catch {
    return false;
  }
}

/** Lee el cuerpo sin confiar en Content-Length: corta apenas se pasa del máximo. Nulo si es demasiado grande. */
export async function readBody(request: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get('content-length') ?? 0) > max) return null;
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { await reader.cancel(); return null; }
    partes.push(value);
  }
  return new Uint8Array(Buffer.concat(partes));
}
export async function readJson(request: Request, max: number): Promise<{ ok: true; data: unknown } | { ok: false; status: 400 | 413 }> {
  const cuerpo = await readBody(request, max);
  if (!cuerpo) return { ok: false, status: 413 };
  try { return { ok: true, data: JSON.parse(new TextDecoder().decode(cuerpo)) }; } catch { return { ok: false, status: 400 }; }
}
/** Respuesta que no se guarda en ningún lado. */
export const privateJson = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
