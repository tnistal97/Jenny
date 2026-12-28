import 'server-only';
import { getDb, type Executor } from '@/db/client';
import { auditLog } from '@/db/schema';

/** Quien hace el cambio desde el panel. */
export interface Actor { userId: string; name: string }

/**
 * Deja registro de una acción: "reserva.crear", "foto.autorizar", "ingreso.fallido".
 * `detail` nunca lleva contraseñas, tokens ni datos de contacto de clientas.
 */
export async function audit(
  entry: { actor: Actor | null; action: string; entity?: string; entityId?: string; detail?: Record<string, unknown> },
  executor: Executor = getDb(),
) {
  await executor.insert(auditLog).values({
    actorId: entry.actor?.userId ?? null, action: entry.action, entity: entry.entity, entityId: entry.entityId, detail: entry.detail,
  });
}
