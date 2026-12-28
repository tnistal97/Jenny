// Lo que el servidor deja anotado sobre las copias de seguridad, la tarea diaria y sobre sí mismo, para que un problema se vea en el
// panel y no solo entrando al servidor. Lo escriben los programas de ops/servidor en ESTADO_DIR: una línea por archivo.
import 'server-only';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { momento } from '@/lib/panel/palabras';

const HORA = 3_600_000;
const DIA = 24 * HORA;
/** La copia y la tarea son diarias, y la prueba de restauración, semanal: se avisa cuando faltan dos seguidas. */
const DIARIA_VIEJA = 48 * HORA;
const SEMANAL_VIEJA = 15 * DIA;
/** Cuánto tiempo se cuenta que el sitio tuvo un problema. */
const PROBLEMA_RECIENTE = 3 * DIA;

const anotacion = z.object({ resultado: z.enum(['bien', 'mal']), cuando: z.iso.datetime({ offset: true }).transform((v) => new Date(v)) });
type Anotacion = z.output<typeof anotacion>;

/** Nulo: no está o no se entiende, que para avisar es lo mismo. */
async function leer(carpeta: string, archivo: string): Promise<Anotacion | null> {
  try { return anotacion.parse(JSON.parse(await readFile(join(/*turbopackIgnore: true*/ carpeta, archivo), 'utf8'))); } catch { return null; }
}

export interface AvisoDelServidor { titulo: string; detalle: string }

/** Los avisos de hoy. Vacío: está todo en orden, o no corre en el servidor (sin ESTADO_DIR, como en una computadora). */
export async function avisosDelServidor(ahora = new Date(), carpeta = process.env.ESTADO_DIR): Promise<AvisoDelServidor[]> {
  if (!carpeta) return [];
  const [copia, prueba, tarea, salud, desde] = await Promise.all([
    leer(carpeta, 'copias.json'), leer(carpeta, 'restauracion.json'), leer(carpeta, 'tareas.json'), leer(carpeta, 'salud.json'),
    stat(/*turbopackIgnore: true*/ carpeta).then((s) => s.birthtime, () => ahora),
  ]);
  // Lo que nunca se anotó se cuenta desde que se instaló el sitio.
  const hace = (a: Anotacion | null) => ahora.getTime() - (a?.cuando ?? desde).getTime();
  const avisos: AvisoDelServidor[] = [];

  if (copia?.resultado === 'mal') avisos.push({ titulo: 'La última copia de seguridad falló', detalle: 'Lo tuyo está bien, pero no se pudo guardar de nuevo aparte.' });
  else if (hace(copia) > DIARIA_VIEJA) avisos.push({ titulo: 'Hace más de dos días que no se hace una copia de seguridad', detalle: 'Tendría que hacerse sola todas las noches.' });

  if (prueba?.resultado === 'mal') avisos.push({ titulo: 'La copia de seguridad no pasó la prueba', detalle: 'Una vez por semana se comprueba que sirva para recuperar todo, y esta vez no salió bien.' });
  else if (hace(prueba) > SEMANAL_VIEJA) avisos.push({ titulo: 'Hace más de dos semanas que no se prueba la copia de seguridad', detalle: 'Tendría que comprobarse sola una vez por semana.' });

  if (tarea?.resultado === 'mal' || hace(tarea) > DIARIA_VIEJA) avisos.push({ titulo: 'La limpieza de todos los días no se está haciendo', detalle: 'Es la que saca las fotos con el plazo vencido y borra los datos viejos de las consultas.' });

  // El control de salud escribe solo si hubo un problema: «mal» mientras dura y «bien» cuando el sitio volvió.
  if (salud && hace(salud) < PROBLEMA_RECIENTE) {
    avisos.push(salud.resultado === 'bien'
      ? { titulo: 'El sitio tuvo un problema y se recuperó solo', detalle: `Volvió a andar: ${momento(salud.cuando)}.` }
      : { titulo: 'El sitio está teniendo un problema', detalle: `Lo notó el control automático: ${momento(salud.cuando)}. Puede que a algunas personas no les abra.` });
  }
  return avisos;
}
