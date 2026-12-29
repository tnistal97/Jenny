// Las puertas del servidor: qué deja pasar cada ruta, llamándolas como las llama un navegador (o alguien que prueba).
import { sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const next = vi.hoisted(() => ({ jar: new Map<string, string>(), headers: new Headers(), despues: [] as Array<() => unknown> }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (n: string) => (next.jar.has(n) ? { name: n, value: next.jar.get(n)! } : undefined), set: (n: string, v: string) => { next.jar.set(n, v); }, delete: (n: string) => { next.jar.delete(n); } }),
  headers: async () => next.headers, draftMode: async () => ({ isEnabled: false }),
}));
vi.mock('next/navigation', () => ({ redirect: (p: string) => { throw new Error(`REDIRECT ${p}`); } }));
vi.mock('next/cache', () => ({ revalidateTag: () => {}, unstable_cache: (f: () => unknown) => f }));
vi.mock('next/server', () => ({ after: (f: () => unknown) => { next.despues.push(f); } }));

const consultas = await import('@/app/api/consultas/route');
const eventos = await import('@/app/api/eventos/route');
const accion = await import('@/app/api/panel/accion/route');
const ingresar = await import('@/app/api/panel/ingresar/route');
const parte = await import('@/app/api/panel/fotos/parte/route');
const descarga = await import('@/app/api/panel/descarga/route');
const media = await import('@/app/media/[...archivo]/route');
const salud = await import('@/app/api/salud/route');
const { getDb } = await import('@/db/client');
const U = await import('@/server/usuarios');

let ip = 0;
const pedir = (ruta: string, cuerpo: unknown, cabeceras: Record<string, string> = {}, metodo = 'POST') =>
  new Request(`http://localhost:3400${ruta}`, { method: metodo, body: metodo === 'GET' ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), headers: { host: 'localhost:3400', origin: 'http://localhost:3400', 'x-real-ip': `203.0.113.${ip}`, 'content-type': 'application/json', ...cabeceras } });
const bien = <T>(r: { ok: true; data: T } | { ok: false; message: string }): T => { if (!r.ok) throw new Error(r.message); return r.data; };
const CLAVE = 'caballo-pila-grapa-correcto';
const secretos: Record<string, string> = {};
async function persona(email: string, role: 'duena' | 'soporte') {
  const inv = bien(await U.inviteUser(null, { email, name: 'Persona Ficticia', role }));
  bien(await U.acceptInvite(inv.path.split('#')[1]!, CLAVE));
  const actor = { userId: inv.userId, name: 'Persona Ficticia' };
  secretos[email] = bien(await U.startSecondFactorSetup(actor)).secret;
  bien(await U.confirmSecondFactorSetup(actor, U.totpCode(U.base32Decode(secretos[email]!), U.totpStep(new Date()) - 1)));
}
/** El mismo código no sirve dos veces: para entrar varias veces en el mismo medio minuto, se olvida el último. */
async function codigo(email: string) {
  await getDb().execute(sql`update admin_users set totp_last_step = null where email = ${email}`);
  return U.totpCode(U.base32Decode(secretos[email]!), U.totpStep(new Date()));
}
async function entrar(email: string) {
  next.jar.clear();
  expect(await (await ingresar.POST(pedir('/api/panel/ingresar/', { paso: 'contrasena', email, password: CLAVE }))).json()).toMatchObject({ ok: true, data: { secondFactor: true } });
  const r = await (await ingresar.POST(pedir('/api/panel/ingresar/', { paso: 'codigo', code: await codigo(email) }))).json();
  expect(r).toMatchObject({ ok: true });
}
const hacer = async (nombre: string, datos: unknown, cabeceras?: Record<string, string>) => { const r = await accion.POST(pedir('/api/panel/accion/', { accion: nombre, datos }, cabeceras)); return { status: r.status, cache: r.headers.get('cache-control'), ...(await r.json()) as { ok: boolean; code?: string; data?: unknown; error?: { code: string } } }; };

beforeAll(async () => { await persona('duena@example.com', 'duena'); await persona('soporte@example.com', 'soporte'); });
beforeEach(() => { ip += 1; next.jar.clear(); next.despues.length = 0; });

describe('GET /api/salud/', () => {
  it('dice si el contenido ya se maneja desde el panel: con eso se decide si la próxima versión lleva fotos', async () => {
    const leer = async () => { const r = await salud.GET(); return { status: r.status, ...(await r.json()) as object }; };
    expect(await leer()).toEqual({ status: 200, ok: true, base: 'responde', contenido: 'repositorio' });
    await getDb().execute(sql`insert into documents (kind, key, draft) values ('pagina', 'prueba-de-salud', '{}')`);
    expect(await leer()).toMatchObject({ contenido: 'panel' });
    await getDb().execute(sql`delete from documents where key = 'prueba-de-salud'`);
  });
});

describe('POST /api/consultas/', () => {
  const pedido = { kind: 'produccion', type: 'campana', services: ['makeup'], dateTbd: true, name: 'Lucía Ficticia', email: 'lucia@example.com', startedAt: Date.now() - 60_000 };
  it('guarda, devuelve el código y el mensaje, y avisa después de responder', async () => {
    const r = await consultas.POST(pedir('/api/consultas/', pedido));
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toContain('no-store');
    expect(await r.json()).toMatchObject({ ok: true, ref: expect.stringMatching(/^[A-Z0-9]{6}$/), measure: true, message: expect.stringContaining('una campaña'), whatsappUrl: expect.stringMatching(/^https:\/\/wa\.me\/5491154761017\?text=/) });
    expect(next.despues).toHaveLength(1);
  });
  it('rechaza lo que no viene del sitio, lo ilegible, lo enorme y lo incompleto', async () => {
    expect((await consultas.POST(pedir('/api/consultas/', pedido, { origin: 'https://otro.example' }))).status).toBe(403);
    expect((await consultas.POST(pedir('/api/consultas/', '{no es json'))).status).toBe(400);
    expect((await consultas.POST(pedir('/api/consultas/', { ...pedido, detail: 'x'.repeat(20_000) }))).status).toBe(413);
    const r = await consultas.POST(pedir('/api/consultas/', { ...pedido, type: 'nada', email: '' }));
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ ok: false, error: { fields: { type: expect.any(String) } } });
  });
  it('a la séptima seguida pide esperar, sin afectar a otra conexión', async () => {
    const estados: number[] = [];
    for (let i = 0; i < 7; i++) estados.push((await consultas.POST(pedir('/api/consultas/', { ...pedido, name: `Persona ${i}` }))).status);
    expect(estados).toEqual([200, 200, 200, 200, 200, 200, 429]);
    ip += 1;
    expect((await consultas.POST(pedir('/api/consultas/', pedido))).status).toBe(200);
  });
  it('si la base falla, responde claro y no anota datos de la persona', async () => {
    const errores: string[] = [];
    const espia = vi.spyOn(console, 'error').mockImplementation((...a) => { errores.push(a.map(String).join(' ')); });
    await getDb().execute(sql`alter table inquiries add constraint prueba_falla check (contact_name <> 'Nombre Que No Debe Verse')`);
    const r = await consultas.POST(pedir('/api/consultas/', { ...pedido, name: 'Nombre Que No Debe Verse' }));
    await getDb().execute(sql`alter table inquiries drop constraint prueba_falla`);
    espia.mockRestore();
    expect(r.status).toBe(500);
    expect((await r.json() as { error: { message: string } }).error.message).toContain('Lo que escribiste sigue acá');
    expect(errores).toHaveLength(1);
    expect(errores.join()).not.toMatch(/Nombre Que|lucia@/);
  });
});

describe('un envío sin JavaScript', () => {
  const comun = (campos: Array<[string, string]>, cabeceras: Record<string, string> = {}) => pedir('/api/consultas/', new URLSearchParams(campos).toString(), { 'content-type': 'application/x-www-form-urlencoded', ...cabeceras });
  it('un pedido completo se guarda y contesta con una página', async () => {
    const r = await consultas.POST(comun([['kind', 'produccion'], ['page', 'producciones'], ['type', 'video'], ['services', 'makeup'], ['services', 'retoques'], ['dateTbd', 'on'], ['duration', 'jornada'], ['name', 'Sin <b>Script</b>'], ['email', 'sin@example.com'], ['website', '']]));
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/html');
    expect(await r.text()).toContain('Recibimos tu pedido.');
    const [fila] = (await getDb().execute<{ kind: string; suspicious: boolean; brief: { services: string[] } }>(sql`select kind, suspicious, brief from inquiries where contact_email = 'sin@example.com'`)).rows;
    expect(fila).toMatchObject({ kind: 'produccion', suspicious: false, brief: { services: ['makeup', 'retoques'] } });
  });
  it('si falta algo, lo dice en castellano y no repite lo escrito como HTML', async () => {
    const r = await consultas.POST(comun([['kind', 'produccion'], ['name', '<script>alert(1)</script>']]));
    expect(r.status).toBe(400);
    const html = await r.text();
    expect(html).toContain('Elegí el tipo de producción');
    expect(html).not.toContain('<script>');
  });
  it('la trampa sigue marcando a los robots, y desde otro sitio no entra', async () => {
    await consultas.POST(comun([['kind', 'produccion'], ['type', 'video'], ['services', 'makeup'], ['dateTbd', 'on'], ['name', 'Robot'], ['email', 'robot@example.com'], ['website', 'http://spam']]));
    expect((await getDb().execute(sql`select suspicious from inquiries where contact_email = 'robot@example.com'`)).rows).toEqual([{ suspicious: true }]);
    expect((await consultas.POST(comun([['kind', 'produccion']], { origin: 'https://otro.example' }))).status).toBe(403);
  });
});

it('POST /api/eventos/ siempre contesta lo mismo, guarde o no', async () => {
  for (const c of [{ type: 'whatsapp_click', path: '/' }, { type: 'inventado' }, '{']) expect((await eventos.POST(pedir('/api/eventos/', c))).status).toBe(204);
  expect((await getDb().execute(sql`select count(*)::int as n from site_events`)).rows[0]).toEqual({ n: 1 });
});

describe('panel', () => {
  it('sin sesión no responde nada, exista o no lo que se pide', async () => {
    for (const n of ['documento.crear', 'consulta.estado', 'no.existe', 'constructor', '__proto__']) expect((await hacer(n, {})).status, n).toBe(401);
    expect((await parte.PUT(pedir('/api/panel/fotos/parte/?foto=x&n=0', 'x', {}, 'PUT'))).status).toBe(401);
    for (const q of ['contenido', 'consultas', 'nada']) expect((await descarga.GET(pedir(`/api/panel/descarga/?que=${q}`, null, {}, 'GET'))).status, q).toBe(401);
  });
  it('con sesión, un pedido desde otro sitio no pasa', async () => {
    await entrar('duena@example.com');
    // Antes de la carga inicial no se crea nada: el sitio quedaría con una sola pregunta y sin lo demás.
    expect(await hacer('documento.crear', { kind: 'pregunta', key: 'antes', draft: {} })).toMatchObject({ ok: false, code: 'sin_carga' });
    await getDb().execute(sql`insert into documents (kind, key, draft) values ('ajuste', 'zona', '{"values":{}}'::jsonb)`);
    expect((await hacer('documento.crear', { kind: 'pregunta', key: 'x', draft: {} }, { origin: 'https://otro.example' })).status).toBe(403);
    const r = await hacer('documento.crear', { kind: 'pregunta', key: 'Una pregunta', draft: { question: '¿Sí?' } });
    expect(r).toMatchObject({ status: 200, ok: true, data: { key: 'una-pregunta' } });
    expect(r.cache).toContain('no-store');
    expect(await hacer('no.existe', {})).toMatchObject({ status: 404, code: 'desconocida' });
    expect(await hacer('documento.crear', { kind: 'cualquiera' })).toMatchObject({ ok: false, code: 'validacion' });
  });
  it('soporte mantiene el sitio y no ve consultas, agenda ni accesos', async () => {
    await entrar('soporte@example.com');
    expect((await hacer('documento.crear', { kind: 'pregunta', key: 'de soporte', draft: {} })).ok).toBe(true);
    for (const n of ['consulta.estado', 'consulta.cargar', 'consulta.suprimir', 'agenda.guardar', 'avisos.activar', 'acceso.invitar', 'acceso.persona', 'copia.consultas']) expect((await hacer(n, {})).status, n).toBe(403);
    expect((await descarga.GET(pedir('/api/panel/descarga/?que=consultas', null, {}, 'GET'))).status).toBe(403);
    expect((await descarga.GET(pedir('/api/panel/descarga/?que=contenido', null, {}, 'GET'))).status).toBe(200);
  });
  it('bajar las consultas pide contraseña y código, y el permiso no sirve para otra cosa', async () => {
    await entrar('duena@example.com');
    expect((await descarga.GET(pedir('/api/panel/descarga/?que=consultas&permiso=1.2', null, {}, 'GET'))).status).toBe(403);
    expect(await hacer('copia.consultas', { password: 'no-es-esta', code: '000000' })).toMatchObject({ ok: false });
    const r = await hacer('copia.consultas', { password: CLAVE, code: await codigo('duena@example.com') });
    expect(r).toMatchObject({ ok: true });
    const csv = await descarga.GET(pedir(`/api/panel/descarga/?que=consultas&permiso=${(r.data as { pass: string }).pass}`, null, {}, 'GET'));
    expect(csv.status).toBe(200);
    expect(await csv.text()).toContain('Lucía Ficticia');
  });
  it('la agenda apagada tampoco responde en el servidor', async () => {
    await entrar('duena@example.com');
    expect(await hacer('agenda.bloquear', { date: '2027-05-01' })).toMatchObject({ ok: false, code: 'apagada' });
  });
});

it('GET /media/ no sale de la carpeta pública ni sirve lo que no está en la base', async () => {
  for (const archivo of [['..', 'privadas', 'x', 'base.jpg'], ['x', '..', '..', 'privadas', 'base.jpg'], ['abc', 'foto-480.webp'], ['abc', 'foto.html'], ['.env']]) {
    expect((await media.GET(new Request('http://localhost:3400/media/x'), { params: Promise.resolve({ archivo }) })).status, archivo.join('/')).toBe(404);
  }
});
