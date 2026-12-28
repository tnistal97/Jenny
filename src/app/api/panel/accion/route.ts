// POST /api/panel/accion/ · { accion, datos } → Result. Un solo lugar para los controles: origen, sesión,
// segundo paso, rol, tamaño y forma de los datos.
import { after } from 'next/server';
import { fail, fromIssues, type Result } from '@/domain/resultado';
import { requireAdminApi, type Session } from '@/server/auth';
import { maintainOncePerDay } from '@/server/mantenimiento';
import { ACCIONES, type NombreDeAccion } from '@/server/panel/acciones';
import { privateJson, readJson } from '@/server/peticion';

const MAX_BYTES = 300_000;

export async function POST(request: Request) {
  const cuerpo = await readJson(request, MAX_BYTES);
  if (!cuerpo.ok) return privateJson(fail('validacion', cuerpo.status === 413 ? 'Es demasiado texto para guardarlo de una vez.' : 'No pudimos leer los datos.'), cuerpo.status);
  const { accion: nombre, datos } = (cuerpo.data ?? {}) as { accion?: unknown; datos?: unknown };
  const accion = typeof nombre === 'string' && Object.hasOwn(ACCIONES, nombre) ? ACCIONES[nombre as NombreDeAccion] : undefined;
  const acceso = await requireAdminApi(request, { duena: accion?.duena, setup: accion?.setup });
  if (!acceso.ok) return acceso.response;
  if (!accion) return privateJson(fail('desconocida', 'El panel se actualizó. Volvé a cargar la página.'), 404);
  const parsed = accion.schema.safeParse(datos ?? {});
  if (!parsed.success) return privateJson(fromIssues(parsed.error.issues));
  try {
    const resultado = await (accion.run as (d: unknown, s: Session) => Promise<Result<unknown>>)(parsed.data, acceso.session);
    after(maintainOncePerDay);
    return privateJson(resultado);
  } catch (error) {
    // El mensaje puede traer datos de la consulta que falló: al registro va solo el tipo.
    console.error(`[panel] ${String(nombre)}:`, (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).name);
    return privateJson(fail('servidor', 'No se pudo guardar. Probá de nuevo en un momento.'), 500);
  }
}
