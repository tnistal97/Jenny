// Lo que encontró la auditoría de seguridad del 27 de diciembre de 2026. Cada prueba es uno de sus casos.
import { createHmac } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const next = vi.hoisted(() => ({ jar: new Map<string, string>(), purgadas: [] as string[], catalogo: {} as Record<string, object> }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (n: string) => (next.jar.has(n) ? { name: n, value: next.jar.get(n)! } : undefined), set: (n: string, v: string) => { next.jar.set(n, v); }, delete: (n: string) => { next.jar.delete(n); } }),
  headers: async () => new Headers(), draftMode: async () => ({ isEnabled: false }),
}));
vi.mock('next/cache', () => ({ revalidateTag: (t: string) => { next.purgadas.push(t); }, unstable_cache: (f: () => unknown) => f }));
vi.mock('next/server', () => ({ after: () => {} }));
vi.mock('next/navigation', () => ({ redirect: (p: string) => { throw new Error(`REDIRECT ${p}`); } }));
vi.mock('@/content/semilla', async (original) => { const m = await original<typeof import('@/content/semilla')>(); return { ...m, seedPermission: (id: string) => ({ ...m.seedPermission(id), /* sin la decisión de mostrarlas: acá se prueba la regla general */ decision: null, ...next.catalogo[id] }) }; });

const { getDb } = await import('@/db/client');
const { adminUsers, auditLog, documents, inquiries, photos } = await import('@/db/schema');
const { seedUuid } = await import('@/content/identidad');
const { ACCIONES } = await import('@/server/panel/acciones');
const { anonymizeOld, createInquiry, createManualInquiry, erasePerson } = await import('@/server/consultas');
const { importDocuments, importPhoto, importState } = await import('@/server/importar');
const { fileStore } = await import('@/server/fotos/almacen');
const F = await import('@/server/fotos/gestion');
const { createSession } = await import('@/server/auth');
const U = await import('@/server/usuarios');
const { hit } = await import('@/server/limites');
const { runMaintenance } = await import('@/server/mantenimiento');
const { getSite, mediaUrl } = await import('@/server/sitio');
const media = await import('@/app/media/[...archivo]/route');
const diaria = await import('@/app/api/tareas/diaria/route');
const consultas = await import('@/app/api/consultas/route');
const { addDays, today } = await import('@/lib/fechas');

const bien = <T>(r: { ok: true; data: T } | { ok: false; message: string }): T => { if (!r.ok) throw new Error(r.message); return r.data; };
type Sesion = Parameters<(typeof ACCIONES)['documento.crear']['run']>[1];
let actor: { userId: string; name: string };
let duena: Sesion;
const abrir = async (url: string) => media.GET(new Request(`http://localhost:3400${url}`), { params: Promise.resolve({ archivo: url.replace('/media/', '').split('/') }) });

beforeAll(async () => {
  const [u] = await getDb().insert(adminUsers).values({ email: 'jenny@example.com', name: 'Jenny Ficticia' }).returning();
  actor = { userId: u!.id, name: u!.name };
  duena = { id: 's', user: { id: u!.id, name: u!.name, email: u!.email, role: 'duena', secondFactor: true }, actor, createdAt: new Date(), expiresAt: new Date() };
  // El catálogo ya tiene un «no» y un «sí» a medias antes de la carga inicial.
  next.catalogo = { f02: { persona: 'rechazada', constancia: null }, f04: { persona: 'autorizada', constancia: 'Por WhatsApp, el 27/12' } };
  for (const f of (await importState()).photos) bien(await importPhoto(actor, f.id, addDays(today(), 20)));
  bien(await importDocuments(actor));
}, 90_000);
beforeEach(() => { next.jar.clear(); next.purgadas.length = 0; });

const foto = async (id: string) => (await getDb().select().from(photos).where(eq(photos.id, seedUuid(id))))[0]!;
const direccion = async (id: string) => mediaUrl((await foto(id)).views.find((v) => v.id === 'completa')!.files[0]!.webp);

describe('A2 · la carga inicial respeta lo que ya se dijo', () => {
  it('un «no» entra como «no», sin plazo, y su trabajo no se publica', async () => {
    expect(await foto('f02')).toMatchObject({ subjectPermission: 'rechazada', provisionalUntil: null });
    expect((await getSite()).projects.map((p) => p.key)).not.toContain('labio-rosa-ladrillo');
    expect((await abrir(await direccion('f02'))).status).toBe(404);
  });
  it('un «sí» a medias se conserva con su constancia', async () => {
    expect(await foto('f04')).toMatchObject({ subjectPermission: 'autorizada', authorPermission: 'pendiente', provisionalUntil: addDays(today(), 20), permissionNote: expect.stringContaining('Por WhatsApp, el 27/12') });
  });
});

describe('A1 · una foto que no se puede mostrar tampoco abre por su dirección', () => {
  it('con un «no»: 404 para cualquiera; con la sesión del panel se ve y no se guarda', async () => {
    const url = await direccion('f03');
    const antes = await abrir(url);
    expect([antes.status, antes.headers.get('cache-control')]).toEqual([200, 'public, max-age=86400']);
    bien(await F.updatePhotos(actor, [seedUuid('f03')], { subjectPermission: 'rechazada', provisionalUntil: null }));
    expect(next.purgadas).toEqual(['sitio']);
    const despues = await abrir(url);
    expect([despues.status, despues.headers.get('cache-control')]).toEqual([404, 'no-store']);
    next.jar.set('sesion', (await createSession(actor.userId, null)).token);
    const panel = await abrir(url);
    expect([panel.status, panel.headers.get('cache-control')]).toEqual([200, 'private, no-store']);
  });
  it('M1 · con el plazo vencido, lo mismo, y la tarea diaria renueva las páginas', async () => {
    const url = await direccion('f05');
    expect((await abrir(url)).status).toBe(200);
    await getDb().update(photos).set({ provisionalUntil: addDays(today(), -1) }).where(eq(photos.id, seedUuid('f05')));
    expect((await abrir(url)).status).toBe(404);
    const pedir = (clave?: string) => diaria.POST(new Request('http://localhost:3400/api/tareas/diaria/', { method: 'POST', headers: clave ? { authorization: `Bearer ${clave}` } : {} }));
    expect((await pedir()).status).toBe(404);
    expect((await pedir('otra')).status).toBe(404);
    expect(next.purgadas).toEqual([]);
    const r = await pedir(createHmac('sha256', process.env.APP_SECRET!).update('tarea-diaria').digest('base64url'));
    expect(await r.json()).toMatchObject({ ok: true, fotosVencidas: 1 });
    expect(next.purgadas).toEqual(['sitio']);
  });
  it('B6 · quitar un acercamiento cierra también su dirección', async () => {
    const f = await foto('f10');
    const detalle = f.views.find((v) => v.id !== 'completa')!;
    const url = mediaUrl(detalle.files[0]!.webp);
    expect((await abrir(url)).status).toBe(200);
    bien(await F.removeView(actor, f.id, detalle.id));
    expect((await abrir(url)).status).toBe(404);
    expect((await abrir(await direccion('f10'))).status).toBe(200);
  });
  it('M3 · al retirar, dice qué direcciones viejas no dependen del panel', async () => {
    const r = bien(await F.retirePhoto(actor, seedUuid('f07'), 'Lo pidió'));
    expect(r.old.length).toBeGreaterThan(5);
    expect(r.old.every((u) => u.startsWith('/fotos/'))).toBe(true);
    process.env.CONTENIDO = 'base';
    expect(bien(await F.retirePhoto(actor, seedUuid('f06'), '')).old).toEqual([]);
    delete process.env.CONTENIDO;
  });
});

describe('B5 · las subidas que nunca terminaron se borran', () => {
  it('una de anteayer se va; una de hoy queda, y una de ayer se puede terminar', async () => {
    const [vieja, hoy] = [crypto.randomUUID(), crypto.randomUUID()];
    await fileStore().write(`privadas/partes/${addDays(today(), -3)}.${vieja}/0`, new Uint8Array([1]));
    bien(await F.storePart(hoy, 0, new Uint8Array([1])));
    expect(await F.removeUnfinishedUploads()).toBe(1);
    expect((await fileStore().list('privadas/partes')).join()).toContain(hoy);
    const deAyer = crypto.randomUUID();
    await fileStore().write(`privadas/partes/${addDays(today(), -1)}.${deAyer}/0`, new Uint8Array([1, 2, 3]));
    expect(await F.finishUpload(actor, deAyer, 1)).toMatchObject({ ok: false, code: expect.not.stringMatching('incompleta') });
  });
});

describe('M4 · borrar a una persona', () => {
  it('encuentra todas sus consultas: por teléfono, mail o Instagram, de una a la otra y sin tope', async () => {
    const cargar = async (d: object) => bien(await createManualInquiry(actor, { contactName: 'Lucía Ficticia', ...d })).id;
    const primera = await cargar({ contactInstagram: 'lucia.ficticia' });
    await cargar({ contactInstagram: 'Lucia.Ficticia', contactEmail: 'lucia@example.com' });
    await cargar({ contactEmail: 'LUCIA@example.com', contactPhone: '11 2233 4455' });
    for (let i = 0; i < 25; i++) await cargar({ contactPhone: '11 2233 4455' });
    const otra = await cargar({ contactName: 'Otra Ficticia', contactPhone: '11 9999 8888' });
    expect(bien(await erasePerson(actor, primera)).erased).toBe(28);
    const quedan = await getDb().select().from(inquiries).where(sql`contact_name is not null or contact_phone is not null or contact_email is not null or contact_instagram is not null`);
    expect(quedan.map((c) => c.id)).toEqual([otra]);
  });
});

describe('M6 · abuso', () => {
  it('desde muchas conexiones: a partir de la 61 en una hora van con las sospechosas y no avisan', async () => {
    const pedido = { kind: 'produccion', type: 'campana', services: ['makeup'], dateTbd: true, name: 'Lucía Ficticia', startedAt: Date.now() - 60_000 };
    for (let i = 0; i < 60; i++) await hit('consultas:todas', 60, 3_600);
    const r = await consultas.POST(new Request('http://localhost:3400/api/consultas/', { method: 'POST', body: JSON.stringify({ ...pedido, email: 'una@example.com' }), headers: { host: 'localhost:3400', origin: 'http://localhost:3400', 'content-type': 'application/json', 'x-real-ip': '10.9.9.9' } }));
    expect(r.status).toBe(200);
    const [fila] = await getDb().select().from(inquiries).where(eq(inquiries.contactEmail, 'una@example.com'));
    expect(fila!.suspicious).toBe(true);
    expect((await createInquiry({ ...pedido, date: null, location: '', people: null, duration: null, company: '', email: 'dos@example.com', phone: null, detail: '', page: '/', reference: null, attribution: {}, website: '', code: null } as never, { ipHash: 'x', demasiadas: true })).notice).toBeNull();
  });
  it('muchas contraseñas a la vez hacen cola, y las que sobran se rechazan sin calcular nada', async () => {
    const r = await Promise.allSettled(Array.from({ length: 40 }, () => U.verifyPassword('cualquiera', U.RELLENO)));
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(22);
    expect(r.filter((x) => x.status === 'rejected' && x.reason instanceof U.Ocupado)).toHaveLength(18);
    expect(await U.verifyPassword('cualquiera', U.RELLENO)).toBe(false);
  }, 30_000);
  it('B9 · la contraseña de relleno cuesta lo mismo que una de verdad', () => { expect(U.needsRehash(U.RELLENO)).toBe(false); });
  it('B12 · de cada bloqueo queda un solo renglón en el registro, y el registro se conserva un año', async () => {
    const { authenticate } = await import('@/server/auth');
    const headers = new Headers({ 'x-real-ip': '10.1.1.1' });
    for (let i = 0; i < 14; i++) await authenticate({ email: 'nadie@example.com', password: 'mala' }, headers);
    expect(await getDb().select().from(auditLog).where(eq(auditLog.action, 'ingreso.bloqueado'))).toHaveLength(1);
    await getDb().insert(auditLog).values({ action: 'vieja', createdAt: new Date(Date.now() - 400 * 86_400_000) });
    await runMaintenance();
    expect(await getDb().select().from(auditLog).where(eq(auditLog.action, 'vieja'))).toHaveLength(0);
  }, 30_000);
});

it('B1 · un error de la base no arrastra los datos de nadie', async () => {
  const error = await getDb().execute(sql`select * from no_existe where nombre = ${'Lucía Ficticia'} and tel = ${'11 2233 4455'}`).then(() => null, (e: unknown) => e as Error & { cause: { code: string } });
  const { inspect } = await import('node:util');
  expect(error!.cause.code).toBe('42P01');
  expect(inspect(error, { depth: 5, showHidden: true })).not.toMatch(/Lucía|2233/);
  // Y las reglas de la base se siguen reconociendo por su nombre.
  const repetida = await getDb().insert(documents).values([{ kind: 'pregunta', key: 'dos', draft: {} }, { kind: 'pregunta', key: 'dos', draft: {} }]).then(() => null, (e: unknown) => e as { cause: { constraint: string } });
  expect(repetida!.cause.constraint).toBe('documents_clave_unica');
});

it('B3 · quien mantiene el sitio no puede cambiar a dónde escriben las clientas', async () => {
  const soporte = { ...duena, user: { ...duena.user, role: 'soporte' as const } };
  const datos = { key: 'contacto', values: { whatsapp: '5491155443322', instagram: 'jennyrojas.makeup' } };
  expect(await ACCIONES['ajustes.guardar'].run(datos, soporte)).toMatchObject({ ok: false, code: 'sin_permiso' });
  expect(await ACCIONES['ajustes.guardar'].run(datos, duena)).toMatchObject({ ok: true });
  expect(await ACCIONES['ajustes.guardar'].run({ key: 'sitio', values: { indexable: true, notice: null } }, soporte)).toMatchObject({ ok: true });
});

it('lo que no terminó en un trabajo se borra a los doce meses, también si nadie entra al panel', async () => {
  const id = bien(await createManualInquiry(actor, { contactName: 'Vieja Ficticia', contactPhone: '11 5555 4444' })).id;
  await getDb().execute(sql`update inquiries set updated_at = now() - interval '13 months', status_changed_at = now() - interval '13 months' where id = ${id}`);
  expect(await anonymizeOld()).toBe(1);
});
