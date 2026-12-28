import 'server-only';
import { lt, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { rateLimits } from '@/db/schema';

/**
 * Cuenta un intento y dice si se pasó del límite. Vive en la base para que valga también después de
 * reiniciar. La clave no debe llevar una IP en claro: usar hashIp() (src/server/peticion.ts).
 */
export async function hit(key: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; remaining: number; count: number }> {
  const ventana = new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ key, windowStart: ventana })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  const count = row?.count ?? 1;
  // Limpieza ocasional de ventanas viejas, sin tareas programadas.
  if (count === 1 && Math.random() < 0.02) await getDb().delete(rateLimits).where(lt(rateLimits.windowStart, new Date(Date.now() - 86_400_000)));
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), count };
}
