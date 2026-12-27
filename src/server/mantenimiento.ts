// Limpieza diaria. La dispara una tarea programada (api/tareas/diaria) y, por si no corrió, la primera visita del día al
// panel. Se puede repetir las veces que haga falta.
import 'server-only';
import { and, isNotNull, lt, or } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { adminInvites, adminSessions, auditLog, rateLimits } from '@/db/schema';
import { today } from '@/lib/fechas';
import { audit } from './auditoria';
import { anonymizeOld } from './consultas';
import { deleteOldEvents } from './eventos';
import { purgeExpired, removeUnfinishedUploads } from './fotos/gestion';
import { hit } from './limites';

export async function runMaintenance(now = new Date()) {
  const db = getDb();
  const anonimizadas = await anonymizeOld(now);
  const sesiones = (await db.delete(adminSessions).where(lt(adminSessions.expiresAt, now)).returning({ id: adminSessions.id })).length;
  const mesAtras = new Date(now.getTime() - 30 * 86_400_000);
  await db.delete(adminInvites).where(or(lt(adminInvites.expiresAt, mesAtras), and(isNotNull(adminInvites.usedAt), lt(adminInvites.usedAt, mesAtras))));
  await db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(now.getTime() - 2 * 86_400_000)));
  const eventos = await deleteOldEvents(now);
  // El registro de acciones se conserva un año.
  await db.delete(auditLog).where(lt(auditLog.createdAt, new Date(now.getTime() - 366 * 86_400_000)));
  const [subidasSinTerminar, fotosVencidas] = [await removeUnfinishedUploads(), await purgeExpired()];
  const resumen = { consultasAnonimizadas: anonimizadas, sesiones, eventos, subidasSinTerminar, fotosVencidas };
  if (Object.values(resumen).some((n) => n > 0)) await audit({ actor: null, action: 'mantenimiento', detail: resumen });
  return resumen;
}

/** La primera visita del día al panel hace la limpieza. */
export async function maintainOncePerDay(): Promise<void> {
  try { if ((await hit(`mantenimiento:${today()}`, 1, 2 * 86_400)).allowed) await runMaintenance(); }
  catch (error) { console.error('[mantenimiento]', (error as Error).message); }
}
