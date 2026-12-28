// Identificadores fijos para lo que viene del repositorio: repetir la carga inicial no duplica nada.
import { createHash } from 'node:crypto';

/** El identificador que tiene en la base cada foto de la semilla. */
export function seedUuid(seedId: string): string {
  const h = createHash('sha256').update(`jenny-rojas|foto|${seedId}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
