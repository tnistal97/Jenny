// Avisos al celular de Jenny cuando entra una consulta (Web Push). Sin claves VAPID quedan apagados y nada
// más cambia. En el iPhone funcionan solo si el panel está agregado a la pantalla de inicio.
import 'server-only';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { sendNotification } from 'web-push';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { adminUsers, pushSubscriptions } from '@/db/schema';
import { INQUIRY_KIND_LABEL } from '@/domain/estados';
import { fail, fromIssues, ok, type Result } from '@/domain/resultado';
import { formatDay } from '@/lib/fechas';
import { audit, type Actor } from './auditoria';
import type { InquiryNotice } from './consultas';
import { siteUrl } from './env';

// La dirección a la que se manda cada aviso la informa el navegador. Solo se aceptan los servicios de Apple,
// Google, Mozilla y Microsoft: si no, el servidor se podría usar para llamar a cualquier lado.
const HOSTS = [/^(.+\.)?push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^(.+\.)?notify\.windows\.com$/];
export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  return url.protocol === 'https:' && !url.port && !url.username && !url.password && HOSTS.some((h) => h.test(url.hostname.toLowerCase()));
}

const subscriptionSchema = z.object({
  endpoint: z.string().max(1000).refine(isAllowedPushEndpoint, 'Este navegador usa un servicio de avisos que no reconocemos.'),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{20,200}=*$/), auth: z.string().regex(/^[\w-]{8,100}=*$/) }),
  device: z.string().trim().max(80).nullish(),
});

const claves = () => { const [publicKey, privateKey] = [process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY]; return publicKey && privateKey ? { publicKey, privateKey } : null; };
/** Clave pública para suscribirse, o nulo si los avisos están apagados. */
export const pushPublicKey = () => claves()?.publicKey ?? null;

export async function subscribePush(actor: Actor, input: unknown): Promise<Result> {
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const { endpoint, keys, device } = parsed.data;
  const valores = { userId: actor.userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, device: device ?? null };
  await getDb().insert(pushSubscriptions).values(valores).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: valores });
  await audit({ actor, action: 'avisos.activar' });
  return ok(undefined);
}
export async function unsubscribePush(actor: Actor, endpoint: string): Promise<Result> {
  await getDb().delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, actor.userId)));
  await audit({ actor, action: 'avisos.desactivar' });
  return ok(undefined);
}

interface PushMessage { title: string; body: string; url: string; tag: string }
/** Nunca tira un error: una falla del servicio de avisos no puede afectar a la consulta que lo disparó. */
export async function sendPush(message: PushMessage, onlyUserId?: string): Promise<number> {
  const vapid = claves();
  if (!vapid) return 0;
  try {
    const db = getDb();
    // `soporte` no ve consultas: tampoco recibe el aviso.
    const destinos = await db.select({ id: pushSubscriptions.id, endpoint: pushSubscriptions.endpoint, p256dh: pushSubscriptions.p256dh, auth: pushSubscriptions.auth })
      .from(pushSubscriptions).innerJoin(adminUsers, eq(adminUsers.id, pushSubscriptions.userId))
      .where(and(isNull(adminUsers.disabledAt), eq(adminUsers.role, 'duena'), onlyUserId ? eq(pushSubscriptions.userId, onlyUserId) : undefined));
    const [vencidas, entregadas]: [string[], string[]] = [[], []];
    await Promise.all(destinos.filter((d) => isAllowedPushEndpoint(d.endpoint)).map(async (d) => {
      try {
        await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(message), { vapidDetails: { subject: siteUrl(), ...vapid }, TTL: 86_400, urgency: 'high', timeout: 8_000 });
        entregadas.push(d.id);
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) vencidas.push(d.id);
        else console.error('[avisos] no se pudo entregar:', status ?? (error as Error).name);
      }
    }));
    if (vencidas.length) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, vencidas));
    if (entregadas.length) await db.update(pushSubscriptions).set({ lastSuccessAt: new Date() }).where(inArray(pushSubscriptions.id, entregadas));
    return entregadas.length;
  } catch (error) {
    console.error('[avisos] falló el envío:', (error as Error).name);
    return 0;
  }
}

/** Sin nombre ni contacto: la pantalla bloqueada la ve cualquiera. */
export const inquiryPush = (n: InquiryNotice): PushMessage => ({
  title: n.kind === 'produccion' ? 'Nuevo pedido de producción' : 'Nueva consulta', body: n.eventDate ? formatDay(n.eventDate) : INQUIRY_KIND_LABEL[n.kind], url: `/panel/consultas/${n.id}/`, tag: `consulta-${n.id}`,
});
export async function sendTestPush(actor: Actor): Promise<Result> {
  if (!claves()) return fail('avisos_apagados', 'Los avisos todavía no están configurados.');
  return (await sendPush({ title: 'Jenny Rojas', body: 'Los avisos están funcionando.', url: '/panel/', tag: 'prueba' }, actor.userId)) > 0 ? ok(undefined) : fail('sin_dispositivos', 'No pudimos entregar el aviso. Activalos de nuevo en este celular.');
}
