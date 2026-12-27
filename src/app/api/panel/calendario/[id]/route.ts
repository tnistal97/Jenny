// GET /api/panel/calendario/<id>/ · un trabajo para sumar al calendario del iPhone.
import { fail } from '@/domain/resultado';
import { bookingIcs, getBooking } from '@/server/agenda';
import { requireAdminApi } from '@/server/auth';
import { privateJson } from '@/server/peticion';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acceso = await requireAdminApi(request, { duena: true });
  if (!acceso.ok) return acceso.response;
  const trabajo = await getBooking((await params).id);
  if (!trabajo) return privateJson(fail('no_encontrado', 'Ese trabajo ya no está en la agenda.'), 404);
  return new Response(bookingIcs(trabajo), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="trabajo.ics"', 'cache-control': 'private, no-store' } });
}
