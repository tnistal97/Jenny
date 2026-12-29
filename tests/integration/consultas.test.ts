// Consultas y agenda contra la base.
import { eq, sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ revalidateTag: () => {}, unstable_cache: (f: () => unknown) => f }));
vi.mock('next/headers', () => ({ draftMode: async () => ({ isEnabled: false }) }));

const { getDb } = await import('@/db/client');
const { adminUsers, inquiries, inquiryEvents, siteEvents } = await import('@/db/schema');
const C = await import('@/server/consultas');
const A = await import('@/server/agenda');
const { recordEvent, contactSummary, deleteOldEvents, siteEventSchema } = await import('@/server/eventos');
const { exportConversions, exportInquiries } = await import('@/server/respaldo');
const { saveSettings } = await import('@/server/ajustes');
const { parseInquiry } = await import('@/domain/consultas');
const { addDays, today } = await import('@/lib/fechas');

let actor: { userId: string; name: string };
beforeAll(async () => { const [u] = await getDb().insert(adminUsers).values({ email: 'jenny@example.com', name: 'Jenny Ficticia' }).returning(); actor = { userId: u!.id, name: u!.name }; });
const bien = <T>(r: { ok: true; data: T } | { ok: false; message: string }): T => { if (!r.ok) throw new Error(r.message); return r.data; };
const pedido = (extra: object = {}) => {
  const r = parseInquiry({ kind: 'produccion', type: 'editorial', services: ['makeup', 'brows'], date: addDays(today(), 20), location: 'Palermo', people: '3', name: 'Lucía Ficticia', company: 'Estudio Ejemplo', email: 'lucia@example.com', phone: '11 15 2233-4455', detail: 'Dos looks', page: 'producciones', startedAt: Date.now() - 30_000, attribution: { utmSource: 'google', utmMedium: 'cpc', utmCampaign: 'producciones', gclid: 'abc', landing: '/producciones/?x=1' }, ...extra });
  if (!r.success) throw new Error(r.error.message);
  return r.data;
};

describe('entrada desde el sitio', () => {
  it('guarda el pedido con su origen y avisa sin datos de la persona', async () => {
    const r = await C.createInquiry(pedido(), { ipHash: 'a' });
    expect(r.ref).toMatch(/^[A-Z0-9]{6}$/);
    expect(Object.keys(r.notice!)).toEqual(['id', 'kind', 'eventDate']);
    const d = (await C.getInquiry(r.notice!.id))!;
    expect(d.inquiry).toMatchObject({ kind: 'produccion', status: 'nueva', people: 3, contactPhone: '5491122334455', source: 'google_ads', suspicious: false });
    expect(d.inquiry.brief).toMatchObject({ type: 'editorial', company: 'Estudio Ejemplo', services: ['makeup', 'brows'] });
    expect(d.inquiry.attribution).toMatchObject({ landing: '/producciones/', gclid: 'abc' });
  });
  it('el mismo envío dos veces a la vez es uno solo', async () => {
    const p = pedido({ name: 'Doble Toque', phone: '', email: 'doble@example.com' });
    const [a, b, c] = await Promise.all([1, 2, 3].map(() => C.createInquiry(p, { ipHash: 'b' })));
    expect(new Set([a!.ref, b!.ref, c!.ref]).size).toBe(1);
    expect([a, b, c].filter((x) => x!.notice)).toHaveLength(1);
    expect([a, b, c].filter((x) => x!.measure)).toHaveLength(1);
    expect((await C.createInquiry(p, { ipHash: 'otra' })).ref).not.toBe(a!.ref);
  });
  it('lo sospechoso se guarda aparte y no avisa; rescatarlo lo devuelve a las nuevas', async () => {
    const antes = (await C.listInquiries()).counts;
    for (const trampa of [{ website: 'http://spam' }, { startedAt: null }, { startedAt: Date.now() }]) expect((await C.createInquiry(pedido({ name: `Robot ${JSON.stringify(trampa).slice(0, 14)}`, ...trampa }), { ipHash: 'c' }))).toMatchObject({ notice: null, measure: false });
    const despues = (await C.listInquiries({ view: 'sospechosas' }));
    expect(despues.counts).toMatchObject({ abiertas: antes.abiertas, sospechosas: antes.sospechosas + 3 });
    bien(await C.resolveSuspicious(actor, despues.items[0]!.id, true));
    bien(await C.resolveSuspicious(actor, despues.items[1]!.id, false));
    expect((await C.listInquiries()).counts).toMatchObject({ abiertas: antes.abiertas + 1, sospechosas: antes.sospechosas + 1 });
  });
});

describe('panel', () => {
  it('cambia de estado con historia, guarda el presupuesto y encuentra por cualquier dato', async () => {
    const { notice } = await C.createInquiry(pedido({ name: 'Sofía Núñez', email: 'nunez@example.com', phone: '11 4444-5555' }), { ipHash: 'd' });
    const id = notice!.id;
    bien(await C.changeStatus(actor, id, 'contactada', 'La llamé'));
    bien(await C.updateInquiry(actor, id, { quoteAmount: '120000', quoteDetail: 'Maquillaje y retoques', notes: 'Prefiere mail' }));
    bien(await C.changeStatus(actor, id, 'presupuestada'));
    expect(await C.updateInquiry(actor, id, { eventDate: '2027-02-30' })).toMatchObject({ ok: false, fields: { eventDate: 'Revisá la fecha.' } });
    expect((await C.updateInquiry(actor, 'x', {})).ok).toBe(false);
    const d = (await C.getInquiry(id))!;
    expect(d.inquiry).toMatchObject({ status: 'presupuestada', quoteAmount: 120000 });
    expect(d.events.map((e) => e.to)).toEqual(['presupuestada', 'contactada', 'nueva']);
    for (const q of ['nunez', 'NÚÑEZ', '4444 5555', '011 4444-5555', d.inquiry.ref.toLowerCase(), 'prefiere mail', 'estudio ejemplo']) expect((await C.listInquiries({ q })).items.map((i) => i.id), q).toContain(id);
    expect((await C.listInquiries({ q: '100%' })).items).toEqual([]);
  });
  it('un mensaje de WhatsApp pegado recupera de qué campaña vino', async () => {
    await getDb().insert(siteEvents).values({ type: 'whatsapp_click', path: '/cejas/', source: 'instagram', campaign: 'cejas-marzo', code: 'K7QF4M' });
    const { id } = bien(await C.createManualInquiry(actor, { contactName: 'Marta', pasted: 'Hola Jenny, quiero hacerme las cejas. (web: cejas · K7QF4M)' }));
    expect((await C.getInquiry(id))!.inquiry).toMatchObject({ ref: 'K7QF4M', source: 'instagram', page: '/cejas/', status: 'contactada', attribution: { utmCampaign: 'cejas-marzo' } });
    expect(await C.createManualInquiry(actor, { contactName: 'Marta', pasted: '(web: cejas · K7QF4M)' })).toMatchObject({ ok: false, code: 'repetida' });
    expect(await C.createManualInquiry(actor, {})).toMatchObject({ ok: false });
  });
  it('suprimir borra todas las consultas de la persona y no deja rastro', async () => {
    const datos = { name: 'Persona Borrable', email: 'borrable@example.com', phone: '11 6666-7777' };
    const a = (await C.createInquiry(pedido(datos), { ipHash: 'e' })).notice!.id;
    const b = (await C.createInquiry(pedido({ ...datos, name: 'P. Borrable', detail: 'otro' }), { ipHash: 'e' })).notice!.id;
    bien(await C.changeStatus(actor, b, 'contactada', 'Nota con su nombre'));
    expect((await C.getInquiry(a))!.others.map((o) => o.id)).toEqual([b]);
    expect(bien(await C.erasePerson(actor, a))).toEqual({ erased: 2 });
    const filas = await getDb().execute(sql`select i::text as t from inquiries i where id in (${a}, ${b}) union all select e::text from inquiry_events e where inquiry_id in (${a}, ${b})`);
    expect(JSON.stringify(filas.rows)).not.toMatch(/Borrable|66667777|Estudio Ejemplo|Nota con|gclid/i);
  });
  it('a los doce meses se borran los datos de lo que no avanzó, y solo eso', async () => {
    const vieja = (await C.createInquiry(pedido({ name: 'Vieja' }), { ipHash: 'f' })).notice!.id;
    const hecha = (await C.createInquiry(pedido({ name: 'Hecha' }), { ipHash: 'f' })).notice!.id;
    bien(await C.changeStatus(actor, hecha, 'realizada'));
    const hace = new Date(Date.now() - 400 * 86_400_000);
    for (const id of [vieja, hecha]) await getDb().update(inquiries).set({ updatedAt: hace, statusChangedAt: hace }).where(eq(inquiries.id, id));
    expect(await C.anonymizeOld()).toBe(1);
    expect(await C.anonymizeOld()).toBe(0);
    expect((await C.getInquiry(vieja))!.inquiry).toMatchObject({ contactName: null, contactEmail: null, status: 'nueva' });
    expect((await C.getInquiry(hecha))!.inquiry.contactName).toBe('Hecha');
  });
  it('la planilla no ejecuta fórmulas y el resumen separa toques de consultas', async () => {
    await C.createInquiry(pedido({ name: '=HYPERLINK("http://malo")' }), { ipHash: 'g' });
    const csv = await exportInquiries();
    expect(csv).toContain(`"'=HYPERLINK(""http://malo"")"`);
    expect(await recordEvent(siteEventSchema.parse({ type: 'whatsapp_click', path: '/contacto/?tel=11', code: 'no es un código' }), 'h')).toBe(true);
    const r = await contactSummary(30);
    expect(r.events.whatsapp_click).toBe(2);
    expect(r.byPath.map((p) => p.path).sort()).toEqual(['/cejas/', '/contacto/']);
    expect(r.inquiries).toBeGreaterThan(4);
  });
});

describe('lo que se le cuenta a Google Ads', () => {
  const GCLID = 'Cj0KCQiA-ejemplo_ficticio.123';
  const toque = (extra: object) => recordEvent(siteEventSchema.parse({ type: 'whatsapp_click', path: '/contacto/', attribution: { gclid: GCLID, utmCampaign: 'eventos' }, ...extra }), 'ads');
  const eventos = async () => (await getDb().select().from(siteEvents)).filter((e) => e.campaign === 'eventos');
  it('el clic del anuncio se guarda solo si después se lo puede unir a una consulta, y se borra a los noventa días', async () => {
    await toque({});
    await toque({ code: 'M4QF7K' });
    await toque({ code: 'M4QF7L', attribution: { gclid: '<script>', utmCampaign: 'eventos' } });
    expect((await eventos()).map((e) => e.adClick)).toEqual([null, { gclid: GCLID }, null]);
    await deleteOldEvents(new Date(Date.now() + 89 * 86_400_000));
    expect((await eventos()).filter((e) => e.adClick)).toHaveLength(1);
    await deleteOldEvents(new Date(Date.now() + 91 * 86_400_000));
    expect((await eventos()).filter((e) => e.adClick)).toHaveLength(0);
    expect(await eventos()).toHaveLength(3);
  });
  it('una consulta que avanza sale en la planilla, con fecha e importe y sin nada de la persona', async () => {
    await toque({ code: 'N4QF7K' });
    const { id } = bien(await C.createManualInquiry(actor, { contactName: 'Persona Reservada', contactPhone: '11 7777-8888', pasted: 'Hola Jenny (web: contacto · N4QF7K)' }));
    expect((await C.getInquiry(id))!.inquiry).toMatchObject({ source: 'google_ads', attribution: { gclid: GCLID, utmCampaign: 'eventos' } });
    const suyas = async () => (await exportConversions()).split('\r\n').filter((l) => l.includes('N4QF7K'));
    expect(await suyas()).toEqual([]);
    bien(await C.updateInquiry(actor, id, { quoteAmount: '90000' }));
    bien(await C.changeStatus(actor, id, 'presupuestada'));
    expect(await suyas()).toEqual([expect.stringMatching(/^Cj0KCQiA-ejemplo_ficticio\.123,Jenny - Consulta calificada,\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,,,N4QF7K$/)]);
    bien(await C.changeStatus(actor, id, 'confirmada'));
    expect((await suyas())[1]).toMatch(/,Jenny - Reserva confirmada,\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,90000(\.00)?,ARS,N4QF7K$/);
    // Una reserva que se cae deja de contar; el presupuesto que se pasó, no.
    bien(await C.changeStatus(actor, id, 'descartada'));
    expect(await suyas()).toHaveLength(1);
    const todo = await exportConversions();
    expect(todo.split('\r\n').slice(0, 2)).toEqual(['Parameters:TimeZone=America/Argentina/Buenos_Aires', 'Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency,Order ID']);
    expect(todo).not.toMatch(/Persona|77778888|@/);
    // Google no acepta avisos de más de noventa días.
    expect(await exportConversions(new Date(Date.now() + 91 * 86_400_000))).not.toContain('N4QF7K');
  });
});

describe('agenda', () => {
  const dia = addDays(today(), 10);
  const trabajo = (extra: object = {}) => ({ title: 'Campaña de Lucía', status: 'confirmada', date: dia, from: '09:00', to: '13:00', location: 'Estudio secreto', notes: 'privado', ...extra });
  it('dos confirmados no se superponen; las opciones sí, con aviso', async () => {
    const a = bien(await A.saveBooking(actor, null, trabajo()));
    expect(await A.saveBooking(actor, null, trabajo({ from: '12:00', to: '15:00' }))).toMatchObject({ ok: false, code: 'superposicion' });
    const b = bien(await A.saveBooking(actor, null, trabajo({ title: 'Opción', status: 'tentativa', from: '12:00', to: '15:00' })));
    expect(b.overlaps).toEqual(['Campaña de Lucía']);
    expect(await A.setBookingStatus(actor, b.id, 'confirmada')).toMatchObject({ ok: false, code: 'superposicion' });
    expect((await A.readAgenda(dia, dia)).bookings.map((x) => x.id).sort()).toEqual([a.id, b.id].sort());
    expect(A.bookingIcs((await A.getBooking(a.id))!)).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*SUMMARY:Campaña de Lucía\r\n[\s\S]*END:VCALENDAR\r\n$/);
  });
  it('una fiesta que cruza la medianoche termina al día siguiente', async () => {
    const { id } = bien(await A.saveBooking(actor, null, trabajo({ title: 'Fiesta', date: addDays(dia, 5), from: '21:00', to: '02:00' })));
    const b = (await A.getBooking(id))!;
    expect(b.endsAt.getTime() - b.startsAt.getTime()).toBe(5 * 3_600_000);
    expect(A.bookingTimes(b)).toEqual({ date: addDays(dia, 5), from: 1260, to: 120, endDate: addDays(dia, 6) });
  });
  it('el calendario público viene apagado y prendido no cuenta nada privado', async () => {
    const mes = dia.slice(0, 7);
    expect(await A.publicAvailability(mes)).toBeNull();
    bien(await saveSettings(actor, 'modulos', { agenda: true }));
    expect(await A.publicAvailability(mes)).toBeNull();
    bien(await saveSettings(actor, 'modulos', { agenda: true, calendarioPublico: true }));
    bien(await saveSettings(actor, 'calendario', { week: Array.from({ length: 7 }, () => ['manana', 'tarde']), minNoticeDays: 1, monthsAhead: 6, minFreeMinutes: 240 }));
    const r = (await A.publicAvailability(mes))!;
    expect(r.days.find((d) => d.date === dia)).toEqual({ date: dia, state: 'parcial', parts: ['tarde'] });
    expect(JSON.stringify(r)).not.toMatch(/Luc|secreto|privado|Fiesta/i);
    bien(await A.saveBlock(actor, { date: dia, reason: 'Vacaciones' }));
    expect((await A.publicAvailability(mes))!.days.find((d) => d.date === dia)!.state).toBe('cerrado');
  });
});

it('los registros de historia quedan atados a su consulta', async () => {
  const [n] = (await getDb().select({ n: sql<number>`count(*)`.mapWith(Number) }).from(inquiryEvents));
  expect(n!.n).toBeGreaterThan(5);
});
