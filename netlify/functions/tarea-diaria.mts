// Netlify la corre todos los días a las 00:10 de Buenos Aires, solo en el sitio publicado. Una foto que se mostraba por un
// plazo deja de verse esa misma noche.
import { createHmac } from 'node:crypto';

export default async function tareaDiaria() {
  const { APP_SECRET = '', DATABASE_URL = '', URL: sitio = '' } = process.env;
  if (!DATABASE_URL || APP_SECRET.length < 32 || !sitio) return; // Todavía sin panel: no hay nada que vencer.
  const clave = createHmac('sha256', APP_SECRET).update('tarea-diaria').digest('base64url');
  const r = await fetch(`${sitio}/api/tareas/diaria/`, { method: 'POST', headers: { authorization: `Bearer ${clave}` } });
  if (!r.ok) throw new Error(`La tarea diaria respondió ${r.status}`);
}

export const config = { schedule: '10 3 * * *' };
