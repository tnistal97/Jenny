// PUT /api/panel/fotos/parte/?foto=<uuid>&n=0 · una parte de una foto (hasta 3 MB). Si se corta la
// señal, se repite esa parte y no la foto entera.
import { fail } from '@/domain/resultado';
import { requireAdminApi } from '@/server/auth';
import { storePart } from '@/server/fotos/gestion';
import { MAX_PART_BYTES } from '@/server/fotos/procesar';
import { privateJson, readBody } from '@/server/peticion';

export async function PUT(request: Request) {
  const acceso = await requireAdminApi(request);
  if (!acceso.ok) return acceso.response;
  const { searchParams } = new URL(request.url);
  const datos = await readBody(request, MAX_PART_BYTES);
  if (!datos) return privateJson(fail('muy_pesada', 'La foto llegó demasiado pesada. Probá elegirla de nuevo.'), 413);
  try {
    return privateJson(await storePart(searchParams.get('foto') ?? '', Number(searchParams.get('n') ?? -1), datos));
  } catch (error) {
    console.error('[fotos] no se pudo guardar una parte:', (error as Error).name);
    return privateJson(fail('servidor', 'Se cortó la subida. Tocá «Reintentar».'), 500);
  }
}
