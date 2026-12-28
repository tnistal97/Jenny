// POST /api/tareas/diaria/ · lo que tiene que pasar una vez por día aunque nadie entre al panel: vencer los plazos de las
// fotos, borrar los datos que cumplieron su tiempo y renovar las páginas. En Netlify la llama
// netlify/functions/tarea-diaria.mts apenas pasa la medianoche; en un servidor propio, cron.
import { panelReady } from '@/server/env';
import { runMaintenance } from '@/server/mantenimiento';
import { isTaskKey, privateJson } from '@/server/peticion';
import { refreshSite } from '@/server/sitio';

export async function POST(request: Request) {
  if (!panelReady()) return privateJson({ ok: false, code: 'apagado' }, 503);
  if (!isTaskKey(request.headers.get('authorization'))) return privateJson({ ok: false }, 404);
  const resumen = await runMaintenance();
  refreshSite('withdraw');
  return privateJson({ ok: true, ...resumen });
}
