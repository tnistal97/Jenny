// Equipo Consultas y acceso: las funciones que tocan cookies de Next, con el sitio en https.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const next = vi.hoisted(() => ({
  jar: new Map<string, { value: string; options?: Record<string, unknown> }>(),
  headers: new Headers(),
}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (next.jar.has(name) ? { name, value: next.jar.get(name)!.value } : undefined),
    set: (name: string, value: string, options?: Record<string, unknown>) => { next.jar.set(name, { value, options }); },
    delete: (name: string) => { next.jar.delete(name); },
  }),
  headers: async () => next.headers,
}));
vi.mock('next/navigation', () => ({ redirect: (path: string) => { throw new Error(`REDIRECT ${path}`); } }));

process.env.SITE_URL = 'https://jennyrojas.example';

const { acceptInvitation, findSession, getSession, hasPendingSecondFactor, listSessions, login, loginSecondFactor, logout, requireAdmin, requireAdminApi, revokeOtherSessions, revokeSession } = await import('@/server/auth');
const { acceptInvite, base32Decode, confirmSecondFactorSetup, inviteUser, startSecondFactorSetup, totpCode, totpStep } = await import('@/server/usuarios');

const CLAVE = 'caballo-pila-grapa-correcto';
const tokenDe = (path: string) => path.split('#').pop()!;
let n = 0;
async function persona(nombre: string) {
  const email = `${nombre.toLowerCase().replace(/ /g, '.')}@example.com`;
  const invitada = await inviteUser(null, { email, name: nombre });
  if (!invitada.ok) throw new Error(invitada.message);
  const aceptada = await acceptInvite(tokenDe(invitada.data.path), CLAVE);
  if (!aceptada.ok) throw new Error(aceptada.message);
  return { id: invitada.data.userId, email, actor: { userId: invitada.data.userId, name: nombre } };
}

beforeEach(() => {
  next.jar.clear();
  next.headers = new Headers({ 'x-real-ip': `198.51.100.${(n += 1)}`, host: 'jennyrojas.example', 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1' });
});

describe('cookies de sesión', () => {
  it('el ingreso deja la cookie __Host-sesion httpOnly, Secure y SameSite=Lax; salir la borra y cierra la sesión', async () => {
    const p = await persona('Cookie Uno');
    expect(await getSession()).toBeNull();
    await expect(requireAdmin()).rejects.toThrow('REDIRECT /panel/ingresar');
    expect((await requireAdminApi()).ok).toBe(false);

    expect(await login({ email: p.email, password: 'clave-equivocada-000' }, next.headers)).toMatchObject({ ok: false, code: 'credenciales' });
    expect(next.jar.size).toBe(0);
    expect(await login({ email: p.email, password: CLAVE }, next.headers)).toEqual({ ok: true, data: { name: 'Cookie Uno', secondFactor: false } });
    const cookie = next.jar.get('__Host-sesion')!;
    expect(cookie.options).toEqual({ httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 90 * 86_400 });
    expect(next.jar.get('__Host-dispositivo')!.options).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
    expect(next.jar.has('sesion')).toBe(false);

    const sesion = await requireAdmin({ setup: true });
    expect(sesion.actor).toEqual({ userId: p.id, name: 'Cookie Uno' });
    expect(await listSessions(sesion)).toEqual([expect.objectContaining({ device: 'Safari en iPhone', current: true })]);
    await logout();
    expect(next.jar.has('__Host-sesion')).toBe(false);
    expect(await findSession(cookie.value)).toBeNull();
    expect(await getSession()).toBeNull();
  });

  it('las rutas responden 401 sin sesión y 403 a un pedido que no viene del sitio', async () => {
    const p = await persona('Cookie Dos');
    const sin = await requireAdminApi();
    expect(sin.ok).toBe(false);
    if (!sin.ok) {
      expect(sin.response.status).toBe(401);
      expect(await sin.response.json()).toEqual({ ok: false, error: { code: 'sin_sesion', message: 'Se cerró tu sesión. Ingresá de nuevo.' } });
    }
    await login({ email: p.email, password: CLAVE }, next.headers);
    const propio = new Request('https://jennyrojas.example/api/panel/fotos', { method: 'POST', headers: { origin: 'https://jennyrojas.example', host: 'jennyrojas.example' } });
    const ajeno = new Request('https://jennyrojas.example/api/panel/fotos', { method: 'POST', headers: { origin: 'https://otro.example', host: 'jennyrojas.example' } });
    // Sin el segundo paso activado, solo se puede activar.
    const incompleta = await requireAdminApi(propio);
    expect(incompleta.ok ? 200 : incompleta.response.status).toBe(403);
    await expect(requireAdmin()).rejects.toThrow('REDIRECT /panel/ingresar/activar');
    expect((await requireAdminApi(propio, { setup: true })).ok).toBe(true);
    const rechazo = await requireAdminApi(ajeno);
    expect(rechazo.ok ? 200 : rechazo.response.status).toBe(403);
    expect((await requireAdminApi(new Request('https://jennyrojas.example/api/panel/x'), { setup: true })).ok).toBe(true);
  });

  it('cerrar una sesión o todas las demás', async () => {
    const p = await persona('Cookie Tres');
    await login({ email: p.email, password: CLAVE }, next.headers);
    const otroCelular = next.jar.get('__Host-sesion')!.value;
    await login({ email: p.email, password: CLAVE }, next.headers);
    await login({ email: p.email, password: CLAVE }, next.headers);
    const actual = await requireAdmin({ setup: true });
    const abiertas = await listSessions(actual);
    expect(abiertas).toHaveLength(3);
    const ajena = await persona('Cookie Cuatro');
    const { createSession } = await import('@/server/auth');
    const deOtra = await createSession(ajena.id, null);
    const idDeOtra = (await findSession(deOtra.token))!.id;
    // No se puede cerrar la sesión de otra persona.
    expect(await revokeSession(actual, idDeOtra)).toMatchObject({ ok: false });
    expect(await revokeSession(actual, 'no-es-un-id')).toMatchObject({ ok: false });
    expect(await findSession(deOtra.token)).not.toBeNull();
    expect((await revokeSession(actual, abiertas.find((s) => !s.current)!.id)).ok).toBe(true);
    expect(await revokeOtherSessions(actual)).toEqual({ ok: true, data: { closed: 1 } });
    expect(await listSessions(actual)).toHaveLength(1);
    expect(await findSession(otroCelular)).toBeNull();
    expect(await findSession(next.jar.get('__Host-sesion')!.value)).not.toBeNull();
  });

  it('con segundo factor, la cookie del primer paso no abre el panel', async () => {
    const p = await persona('Cookie Cinco');
    const inicio = await startSecondFactorSetup(p.actor);
    if (!inicio.ok) throw new Error(inicio.message);
    const codigo = (paso = 0) => totpCode(base32Decode(inicio.data.secret), totpStep(new Date()) + paso);
    expect((await confirmSecondFactorSetup(p.actor, codigo())).ok).toBe(true);

    expect(await hasPendingSecondFactor()).toBe(false);
    expect(await login({ email: p.email, password: CLAVE }, next.headers)).toEqual({ ok: true, data: { name: 'Cookie Cinco', secondFactor: true } });
    const pendiente = next.jar.get('__Host-sesion')!;
    expect(pendiente.options).toMatchObject({ maxAge: 600 });
    expect(next.jar.has('__Host-dispositivo')).toBe(false);
    expect(await hasPendingSecondFactor()).toBe(true);
    expect(await getSession()).toBeNull();
    await expect(requireAdmin()).rejects.toThrow('REDIRECT /panel/ingresar');
    const api = await requireAdminApi();
    expect(api.ok ? 200 : api.response.status).toBe(401);

    expect(await loginSecondFactor('123456', next.headers)).toMatchObject({ ok: false, code: 'codigo' });
    expect(await loginSecondFactor(codigo(1), next.headers)).toMatchObject({ ok: true, data: { name: 'Cookie Cinco', usedRecoveryCode: false, recoveryLeft: 8 } });
    const completa = next.jar.get('__Host-sesion')!;
    expect(completa.value).not.toBe(pendiente.value);
    expect(completa.options).toMatchObject({ maxAge: 90 * 86_400 });
    expect((await requireAdmin()).user).toMatchObject({ id: p.id, role: 'duena', secondFactor: true });
    expect(await hasPendingSecondFactor()).toBe(false);
  });

  it('soporte entra al panel y no a las consultas', async () => {
    const r = await inviteUser(null, { email: 'soporte@example.com', name: 'Persona Tecnica', role: 'soporte' });
    if (!r.ok) throw new Error(r.message);
    await acceptInvite(tokenDe(r.data.path), CLAVE);
    const actor = { userId: r.data.userId, name: 'Persona Tecnica' };
    const inicio = await startSecondFactorSetup(actor);
    if (!inicio.ok) throw new Error(inicio.message);
    const codigo = (paso = 0) => totpCode(base32Decode(inicio.data.secret), totpStep(new Date()) + paso);
    await confirmSecondFactorSetup(actor, codigo());
    await login({ email: 'soporte@example.com', password: CLAVE }, next.headers);
    await loginSecondFactor(codigo(1), next.headers);
    expect((await requireAdmin()).user.role).toBe('soporte');
    await expect(requireAdmin({ duena: true })).rejects.toThrow('REDIRECT /panel');
    const api = await requireAdminApi(undefined, { duena: true });
    expect(api.ok ? 200 : api.response.status).toBe(403);
  });

  it('aceptar la invitación deja a la persona adentro', async () => {
    const r = await inviteUser(null, { email: 'cookie.seis@example.com', name: 'Cookie Seis' });
    if (!r.ok) throw new Error(r.message);
    expect(await acceptInvitation(tokenDe(r.data.path), 'cookie seis 2027')).toMatchObject({ ok: false, code: 'validacion' });
    expect(next.jar.size).toBe(0);
    expect(await acceptInvitation(tokenDe(r.data.path), CLAVE)).toEqual({ ok: true, data: { name: 'Cookie Seis', secondFactor: false } });
    expect((await requireAdmin({ setup: true })).user.email).toBe('cookie.seis@example.com');
  });
});
