// Las direcciones que cambiaron desde el panel: al renombrar un trabajo o un servicio, la vieja lleva a la nueva.
import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { redirects } from '@/db/schema';
import { hasDatabase } from './env';

export async function renamedPath(path: string): Promise<string | null> {
  if (!hasDatabase()) return null;
  const [fila] = await getDb().select({ to: redirects.toPath }).from(redirects).where(eq(redirects.fromPath, path)).limit(1);
  return fila?.to ?? null;
}
