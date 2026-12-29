// POST /api/consultas/ · recibe un pedido de producción, o una consulta si no hay un WhatsApp cargado. Contesta en
// JSON a la página y con una página simple a un envío sin JavaScript.
import { after } from 'next/server';
import { type InquiryResponse, parseInquiry, PRODUCTION_SERVICE_LABEL } from '@/domain/consultas';
import { productionMessage, whatsappUrl } from '@/domain/mensajes';
import { fromIssues } from '@/domain/resultado';
import { inquiryPush, sendPush } from '@/server/avisos';
import { createInquiry } from '@/server/consultas';
import { panelReady } from '@/server/env';
import { hit } from '@/server/limites';
import { hashIp, isSameOrigin, privateJson, readBody } from '@/server/peticion';
import { fromFormData, handOver, simplePage, writtenMessage } from '@/server/sin-javascript';
import { getSite } from '@/server/sitio';

type Rechazo = Extract<InquiryResponse, { ok: false }>['error'];
const SIN_GUARDAR = 'No pudimos enviarlo. Lo que escribiste sigue acá: probá de nuevo o mandalo por WhatsApp.';

export async function POST(request: Request) {
  const simple = !request.headers.get('content-type')?.includes('json');
  let volver = '/contacto/';
  const rechazar = (status: number, code: Rechazo['code'], message: string, fields?: Record<string, string>) => simple
    ? simplePage(status, 'Falta revisar algo', [message, ...Object.values(fields ?? {}), 'Volvé con el botón Atrás: lo que escribiste sigue ahí.'], [], volver)
    : privateJson({ ok: false, error: { code, message, ...(fields ? { fields } : {}) } } satisfies InquiryResponse, status);

  if (!isSameOrigin(request.headers)) return rechazar(403, 'validacion', 'Este formulario solo se puede enviar desde el sitio.');
  const cuerpo = await readBody(request, 16_000);
  if (!cuerpo) return rechazar(413, 'validacion', 'El mensaje es demasiado largo.');
  let datos: unknown;
  try {
    datos = simple ? fromFormData(await new Response(cuerpo, { headers: { 'content-type': request.headers.get('content-type') ?? '' } }).formData()) : JSON.parse(new TextDecoder().decode(cuerpo));
  } catch { return rechazar(400, 'validacion', SIN_GUARDAR); }
  if ((datos as { kind?: unknown } | null)?.kind === 'produccion') volver = '/producciones/';
  const { whatsapp, instagram } = (await getSite()).settings.contacto;

  // Una clienta sin JavaScript no tiene por qué dejar su contacto: con el mensaje escrito alcanza.
  const guardar = panelReady() && !(simple && (datos as { kind?: unknown }).kind === 'clienta' && whatsapp);
  const parsed = parseInquiry(guardar || !simple || (datos as { kind?: unknown }).kind === 'produccion' ? datos : { ...(datos as object), name: (datos as { name?: string }).name || '·', contact: (datos as { contact?: string }).contact || 'chat' });
  if (!parsed.success) { const { message, fields } = fromIssues(parsed.error.issues); return rechazar(400, 'validacion', message, fields); }
  const pedido = parsed.data;
  if (!guardar) return simple ? handOver(writtenMessage(pedido.name === '·' ? { ...pedido, name: '' } : pedido), whatsapp, instagram, volver) : rechazar(503, 'servidor', SIN_GUARDAR);

  try {
    const ipHash = hashIp(request.headers);
    if (!(await hit(`consulta:${ipHash}`, 6, 600)).allowed || !(await hit(`consulta-dia:${ipHash}`, 30, 86_400)).allowed) {
      return rechazar(429, 'demasiados_intentos', 'Recibimos varios pedidos seguidos desde tu conexión. Esperá unos minutos y volvé a probar.');
    }
    // Y un tope para todas juntas: nadie puede llenar la base ni hacer sonar el teléfono desde muchas conexiones.
    const { count } = await hit('consultas:todas', 60, 3_600);
    if (count > 600) return rechazar(429, 'demasiados_intentos', 'En este momento no podemos recibir pedidos por acá. Escribile por Instagram o por WhatsApp.');
    // Sin JavaScript no hay cómo saber cuándo se abrió la página: eso no la vuelve sospechosa. La trampa, sí.
    const { ref, measure, notice } = await createInquiry(simple ? { ...pedido, startedAt: 1 } : pedido, { ipHash, demasiadas: count > 60 });
    if (notice) after(() => sendPush(inquiryPush(notice)));
    const message = pedido.kind === 'produccion' ? productionMessage({ ...pedido, services: pedido.services.map((s) => PRODUCTION_SERVICE_LABEL[s]) }, ref) : '';
    const url = whatsapp && message ? whatsappUrl(whatsapp, message) : null;
    if (simple) return simplePage(200, 'Recibimos tu pedido.', [`Es el ${ref}. Hasta que Jenny te diga que sí, la fecha sigue libre.`], url ? [['Avisarle también por WhatsApp', url]] : [], volver);
    return privateJson({ ok: true, ref, measure, message, whatsappUrl: url } satisfies InquiryResponse);
  } catch (error) {
    // Nunca el mensaje completo: cuando la base rechaza algo, trae los datos que se intentaban guardar.
    console.error('[consultas] no se pudo guardar:', (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).name);
    return rechazar(500, 'servidor', SIN_GUARDAR);
  }
}
