// GET /api/panel/descarga/?que=contenido | que=conversiones | que=consultas&permiso=…
import { today } from '@/lib/fechas';
import { audit } from '@/server/auditoria';
import { requireAdminApi } from '@/server/auth';
import { fail } from '@/domain/resultado';
import { privateJson } from '@/server/peticion';
import { checkDownloadPass, exportContent, exportConversions, exportInquiries } from '@/server/respaldo';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const que = searchParams.get('que');
  const acceso = await requireAdminApi(request, { duena: que === 'consultas' || que === 'conversiones' });
  if (!acceso.ok) return acceso.response;
  const { actor, user } = acceso.session;
  const archivo = (cuerpo: string, nombre: string, tipo: string) => new Response(cuerpo, { headers: { 'content-type': tipo, 'content-disposition': `attachment; filename="${nombre}"`, 'cache-control': 'private, no-store' } });
  if (que === 'consultas') {
    if (!checkDownloadPass(searchParams.get('permiso'), user.id, 'consultas')) return privateJson(fail('permiso', 'La descarga venció. Pedila de nuevo desde el panel.'), 403);
    await audit({ actor, action: 'copia.consultas' });
    return archivo(await exportInquiries(), `consultas-${today()}.csv`, 'text/csv; charset=utf-8');
  }
  if (que === 'conversiones') {
    await audit({ actor, action: 'copia.conversiones' });
    return archivo(await exportConversions(), `google-ads-${today()}.csv`, 'text/csv; charset=utf-8');
  }
  if (que === 'contenido') {
    await audit({ actor, action: 'copia.contenido' });
    return archivo(JSON.stringify(await exportContent(), null, 1), `contenido-${today()}.json`, 'application/json; charset=utf-8');
  }
  return privateJson(fail('desconocida', 'No existe esa descarga.'), 404);
}
