// Equipo Consultas y acceso: ingreso, sesiones, invitaciones, personas y segundo factor, contra la base.
import { desc, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '@/db/client';
import { adminInvites, adminSessions, adminUsers, auditLog } from '@/db/schema';
import { authenticate, completeSecondFactor, createSession, findSession } from '@/server/auth';
import {
  acceptInvite, base32Decode, changePassword, confirmSecondFactorSetup, disableSecondFactor, getInvite, getSecondFactorStatus, inviteUser, regenerateRecoveryCodes, listUsers,
  setUserDisabled, startSecondFactorSetup, totpCode, totpStep, verifySecondFactor,
} from '@/server/usuarios';

const CLAVE = 'caballo-pila-grapa-correcto';
const DIA = 86_400_000;
let n = 0;
const cabeceras = () => new Headers({ 'x-real-ip': `198.51.100.${(n += 1)}`, 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1' });
const tokenDe = (path: string) => path.split('#').pop()!;

async function persona(nombre: string) {
  const email = `${nombre.toLowerCase().replace(/ /g, ".")}@example.com`;
  const invitada = await inviteUser(null, { email, name: nombre });
  if (!invitada.ok) throw new Error(invitada.message);
  const aceptada = await acceptInvite(tokenDe(invitada.data.path), CLAVE);
  if (!aceptada.ok) throw new Error(aceptada.message);
  return { id: invitada.data.userId, email, actor: { userId: invitada.data.userId, name: nombre } };
}
const entrar = async (email: string, password = CLAVE, mark?: string, now?: Date) => authenticate({ email, password }, cabeceras(), mark, now);
/** Los intentos se cuentan por cuartos de hora de reloj: si la prueba cruzara de uno al otro, la cuenta empezaría de nuevo. */
const aMitadDelCuarto = () => { const cuarto = 900_000; vi.useFakeTimers({ toFake: ['Date'], now: Math.floor(Date.now() / cuarto) * cuarto + cuarto / 2 }); };
afterEach(() => { vi.useRealTimers(); });
const ultimasAcciones = async (cuantas: number) => (await getDb().select().from(auditLog).orderBy(desc(auditLog.id)).limit(cuantas)).map((a) => a.action);

describe('ingreso', () => {
  it('entra con la contraseña correcta y guarda solo la huella del token', async () => {
    const p = await persona('Ficticia Uno');
    const r = await entrar(p.email.toUpperCase());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Buffer.from(r.data.token, 'base64url')).toHaveLength(32);
    const sesiones = await getDb().select().from(adminSessions).where(eq(adminSessions.userId, p.id));
    expect(sesiones).toHaveLength(1);
    expect(sesiones[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sesiones[0]!.tokenHash).not.toContain(r.data.token);
    expect((await findSession(r.data.token))?.user.email).toBe(p.email);
    expect(await ultimasAcciones(1)).toEqual(['ingreso.correcto']);
    const [user] = await getDb().select().from(adminUsers).where(eq(adminUsers.id, p.id));
    expect(user!.passwordHash).toMatch(/^scrypt\$v1\$15\$8\$3\$/);
    expect(user!.lastLoginAt).toBeInstanceOf(Date);
  });

  it('contraseña incorrecta y email inexistente responden lo mismo, y la auditoría no guarda el email ni la clave', async () => {
    const p = await persona('Ficticia Dos');
    const mala = await entrar(p.email, 'otra-clave-distinta-123');
    const nadie = await entrar('no-existe@example.com', 'otra-clave-distinta-123');
    const rara = await authenticate({ email: 'x', password: '' }, cabeceras());
    for (const r of [mala, nadie, rara]) expect(r).toEqual({ ok: false, code: 'credenciales', message: 'El email o la contraseña no coinciden.' });
    const registros = await getDb().select().from(auditLog).where(eq(auditLog.action, 'ingreso.fallido'));
    expect(registros.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(registros)).not.toMatch(/example\.com|otra-clave/);
  });

  it('tarda parecido exista o no el email', async () => {
    const p = await persona('Ficticia Tiempo');
    await entrar('calentamiento@example.com', 'x');
    const medir = async (email: string) => { const t = performance.now(); await entrar(email, 'clave-equivocada-0000'); return performance.now() - t; };
    const [existe, noExiste] = [await medir(p.email), await medir('fantasma@example.com')];
    // Las dos pasan por scrypt: ninguna respuesta puede ser instantánea.
    expect(Math.min(existe, noExiste)).toBeGreaterThan(30);
    expect(Math.max(existe, noExiste) / Math.min(existe, noExiste)).toBeLessThan(4);
  });

  it('frena los intentos por cuenta, pero no deja afuera al celular que ya había entrado', async () => {
    aMitadDelCuarto();
    const p = await persona('Ficticia Tres');
    const primera = await entrar(p.email);
    if (!primera.ok) throw new Error('no entró');
    const marca = primera.data.deviceMark!;
    for (let i = 0; i < 7; i += 1) expect((await entrar(p.email, `clave-incorrecta-${i}`)).ok).toBe(false);
    // Ya van 8 intentos contra la cuenta (1 bueno + 7 malos): el siguiente, aun con la contraseña correcta, se frena.
    const frenada = await entrar(p.email);
    expect(frenada).toMatchObject({ ok: false, code: 'demasiados_intentos' });
    // Un email que no existe se frena igual: no se puede saber cuál existe.
    for (let i = 0; i < 8; i += 1) await entrar('inventada@example.com', 'x');
    expect(await entrar('inventada@example.com', 'x')).toMatchObject({ ok: false, code: 'demasiados_intentos' });
    // El celular de Jenny trae su marca: entra aunque un tercero tenga la cuenta frenada.
    expect((await entrar(p.email, CLAVE, marca)).ok).toBe(true);
    // Una marca inventada o de otra persona no sirve.
    expect(await entrar(p.email, CLAVE, 'AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB')).toMatchObject({ code: 'demasiados_intentos' });
    // De cada cuenta frenada quedó anotado el primer bloqueo, y solo ese.
    expect((await ultimasAcciones(30)).filter((a) => a === 'ingreso.bloqueado')).toHaveLength(2);
  });

  it('frena los intentos desde una misma conexión', async () => {
    aMitadDelCuarto();
    const h = new Headers({ 'x-real-ip': '203.0.113.77' });
    for (let i = 0; i < 20; i += 1) await authenticate({ email: `persona${i}@example.com`, password: 'x' }, h);
    expect(await authenticate({ email: 'otra@example.com', password: 'x' }, h)).toMatchObject({ ok: false, code: 'demasiados_intentos' });
  });

  it('una persona deshabilitada o sin contraseña no entra', async () => {
    const [a, b] = [await persona('Ficticia Cuatro'), await persona('Ficticia Cinco')];
    const sesion = await entrar(a.email);
    expect((await setUserDisabled(b.actor, a.id, true)).ok).toBe(true);
    expect((await entrar(a.email)).ok).toBe(false);
    if (sesion.ok) expect(await findSession(sesion.data.token)).toBeNull();
    const sinClave = await inviteUser(null, { email: 'sinclave@example.com', name: 'Sin Clave' });
    expect(sinClave.ok).toBe(true);
    expect((await entrar('sinclave@example.com', CLAVE)).ok).toBe(false);
  });
});

describe('sesiones', () => {
  it('vence a los 30 días sin uso, se renueva con el uso y nunca pasa de 90', async () => {
    const p = await persona('Ficticia Seis');
    const t0 = new Date('2027-01-01T12:00:00Z');
    const { token } = await createSession(p.id, null, t0);
    const en = (dias: number) => new Date(t0.getTime() + dias * DIA);
    expect(await findSession(token, en(31))).toBeNull();
    expect((await findSession(token, en(29)))?.expiresAt).toEqual(en(59));
    expect(await findSession(token, en(58))).not.toBeNull();
    // Al renovar el día 58 no pasa del tope: 90 días desde que se abrió.
    expect((await findSession(token, en(61)))?.expiresAt).toEqual(en(90));
    expect(await findSession(token, en(89.9))).not.toBeNull();
    expect(await findSession(token, en(90.1))).toBeNull();
  });

  it('una sesión cerrada, un token inventado o uno vacío no abren nada', async () => {
    const p = await persona('Ficticia Siete');
    const { token } = await createSession(p.id, null);
    expect(await findSession(token)).not.toBeNull();
    await getDb().delete(adminSessions).where(eq(adminSessions.userId, p.id));
    expect(await findSession(token)).toBeNull();
    expect(await findSession('')).toBeNull();
    expect(await findSession('x'.repeat(500))).toBeNull();
    expect(await findSession("' or 1=1 --")).toBeNull();
  });

  it('cambiar la contraseña cierra las demás sesiones y la vieja deja de servir', async () => {
    const p = await persona('Ficticia Ocho');
    const [esta, otra] = [await entrar(p.email), await entrar(p.email)];
    if (!esta.ok || !otra.ok) throw new Error('no entró');
    const actual = (await findSession(esta.data.token))!;
    expect(await changePassword(p.actor, { current: 'no-es-la-actual-000', next: 'otra frase bien larga y propia' }, actual.id)).toMatchObject({ ok: false, fields: { current: expect.any(String) } });
    expect(await changePassword(p.actor, { current: CLAVE, next: 'ficticia2027' }, actual.id)).toMatchObject({ ok: false, fields: { next: expect.any(String) } });
    expect((await changePassword(p.actor, { current: CLAVE, next: 'otra frase bien larga y propia' }, actual.id)).ok).toBe(true);
    expect(await findSession(esta.data.token)).not.toBeNull();
    expect(await findSession(otra.data.token)).toBeNull();
    expect((await entrar(p.email, CLAVE)).ok).toBe(false);
    expect((await entrar(p.email, 'otra frase bien larga y propia')).ok).toBe(true);
  });
});

describe('invitaciones', () => {
  it('sirve una sola vez', async () => {
    const r = await inviteUser(null, { email: 'nueva@example.com', name: 'Nueva Ficticia' });
    if (!r.ok) throw new Error(r.message);
    expect(r.data.path).toMatch(/^\/panel\/invitacion\/#[\w-]{43}$/);
    const token = tokenDe(r.data.path);
    const [fila] = await getDb().select().from(adminInvites).where(eq(adminInvites.userId, r.data.userId));
    expect(fila!.tokenHash).not.toContain(token);
    expect(await getInvite(token)).toMatchObject({ ok: true, data: { name: 'Nueva Ficticia', email: 'nueva@example.com' } });
    expect(await acceptInvite(token, 'corta')).toMatchObject({ ok: false, code: 'validacion' });
    expect(await acceptInvite(token, 'nueva ficticia 2027')).toMatchObject({ ok: false, code: 'validacion' });
    expect((await acceptInvite(token, CLAVE)).ok).toBe(true);
    expect(await acceptInvite(token, 'otra-clave-larga-y-buena')).toMatchObject({ ok: false, code: 'invitacion_invalida' });
    expect(await getInvite(token)).toMatchObject({ ok: false, code: 'invitacion_invalida' });
    expect((await entrar('nueva@example.com')).ok).toBe(true);
    expect((await entrar('nueva@example.com', 'otra-clave-larga-y-buena')).ok).toBe(false);
  });

  it('dos pedidos simultáneos con el mismo enlace: entra uno solo', async () => {
    const r = await inviteUser(null, { email: 'carrera@example.com', name: 'Carrera Ficticia' });
    if (!r.ok) throw new Error(r.message);
    const token = tokenDe(r.data.path);
    const intentos = await Promise.all(['frase uno larga y propia', 'frase dos larga y propia', 'frase tres larga y propia'].map((c) => acceptInvite(token, c)));
    expect(intentos.filter((i) => i.ok)).toHaveLength(1);
  });

  it('vence a las 72 horas, y pedir otra anula la anterior', async () => {
    const t0 = new Date('2027-03-01T10:00:00Z');
    const r = await inviteUser(null, { email: 'vencida@example.com', name: 'Vencida Ficticia' }, {}, t0);
    if (!r.ok) throw new Error(r.message);
    const token = tokenDe(r.data.path);
    expect((await getInvite(token, new Date(t0.getTime() + 71 * 3_600_000))).ok).toBe(true);
    expect(await acceptInvite(token, CLAVE, new Date(t0.getTime() + 73 * 3_600_000))).toMatchObject({ ok: false, code: 'invitacion_invalida' });
    const otra = await inviteUser(null, { email: 'VENCIDA@example.com', name: 'Vencida Ficticia' }, {}, t0);
    if (!otra.ok) throw new Error(otra.message);
    expect(otra.data.userId).toBe(r.data.userId);
    expect((await getInvite(token, t0)).ok).toBe(false);
    expect((await getInvite(tokenDe(otra.data.path), t0)).ok).toBe(true);
    expect(await getInvite('token-inventado')).toMatchObject({ ok: false });
  });

  it('recuperar la contraseña con una invitación cierra las sesiones abiertas', async () => {
    const p = await persona('Ficticia Nueve');
    const sesion = await entrar(p.email);
    const r = await inviteUser(p.actor, { email: p.email, name: 'Ficticia Nueve' });
    if (!r.ok || !sesion.ok) throw new Error('falló la preparación');
    expect((await acceptInvite(tokenDe(r.data.path), 'una frase nueva y distinta')).ok).toBe(true);
    expect(await findSession(sesion.data.token)).toBeNull();
  });
});

describe('personas', () => {
  it('lista sin exponer contraseñas y nunca deja el panel sin nadie', async () => {
    const db = getDb();
    await db.delete(adminUsers);
    const [a, b] = [await persona('Ficticia Diez'), await persona('Ficticia Once')];
    await inviteUser(a.actor, { email: 'pendiente@example.com', name: 'Pendiente Ficticia' });
    const lista = await listUsers();
    expect(lista.map((u) => [u.email, u.hasPassword, u.pendingInvite, u.disabled])).toEqual([
      [a.email, true, false, false], [b.email, true, false, false], ['pendiente@example.com', false, true, false],
    ]);
    expect(JSON.stringify(lista)).not.toMatch(/scrypt|passwordHash|totpSecret/);
    expect((await setUserDisabled(a.actor, b.id, true)).ok).toBe(true);
    // Queda una sola persona con contraseña: la que está pendiente no cuenta.
    expect(await setUserDisabled(a.actor, a.id, true)).toMatchObject({ ok: false, code: 'ultima_persona' });
    expect(await inviteUser(a.actor, { email: b.email, name: 'Ficticia Once' })).toMatchObject({ ok: false, code: 'deshabilitada' });
    expect((await setUserDisabled(a.actor, b.id, false)).ok).toBe(true);
    expect(await inviteUser(a.actor, { email: 'no-es-email', name: 'A' })).toMatchObject({ ok: false, code: 'validacion' });
  });
});

describe('segundo factor', () => {
  const codigo = (secret: string, now: Date, paso = 0) => totpCode(base32Decode(secret), totpStep(now) + paso);
  async function conSegundoFactor(nombre: string) {
    const p = await persona(nombre);
    const inicio = await startSecondFactorSetup(p.actor);
    if (!inicio.ok) throw new Error(inicio.message);
    const confirmado = await confirmSecondFactorSetup(p.actor, codigo(inicio.data.secret, new Date()));
    if (!confirmado.ok) throw new Error(confirmado.message);
    return { ...p, secret: inicio.data.secret, uri: inicio.data.uri, recovery: confirmado.data.recoveryCodes };
  }

  it('se activa confirmando un código; el secreto queda cifrado y los códigos de recuperación, solo como huella', async () => {
    const p = await persona('Ficticia Doce');
    const inicio = await startSecondFactorSetup(p.actor);
    if (!inicio.ok) throw new Error(inicio.message);
    expect(inicio.data.uri).toBe(`otpauth://totp/Jenny%20Rojas%3A${encodeURIComponent(p.email)}?secret=${inicio.data.secret}&issuer=Jenny%20Rojas&algorithm=SHA1&digits=6&period=30`);
    expect(await confirmSecondFactorSetup(p.actor, '000000')).toMatchObject({ ok: false, code: 'codigo' });
    expect((await getSecondFactorStatus(p.id)).enabled).toBe(false);
    // Sin confirmar, el ingreso sigue siendo de un paso.
    expect(await entrar(p.email)).toMatchObject({ ok: true, data: { secondFactorPending: false } });
    const confirmado = await confirmSecondFactorSetup(p.actor, codigo(inicio.data.secret, new Date()));
    if (!confirmado.ok) throw new Error(confirmado.message);
    expect(confirmado.data.recoveryCodes).toHaveLength(8);
    expect(new Set(confirmado.data.recoveryCodes).size).toBe(8);
    const [user] = await getDb().select().from(adminUsers).where(eq(adminUsers.id, p.id));
    expect(user!.totpSecret).toMatch(/^v1\./);
    expect(user!.totpSecret).not.toContain(inicio.data.secret);
    expect(JSON.stringify(user!.recoveryCodes)).not.toContain(confirmado.data.recoveryCodes[0]);
    expect(await getSecondFactorStatus(p.id)).toMatchObject({ enabled: true, recoveryLeft: 8 });
    expect(await startSecondFactorSetup(p.actor)).toMatchObject({ ok: false, code: 'ya_activo' });
  });

  it('ingreso en dos pasos: la sesión pendiente no abre nada y al validar cambia el token', async () => {
    const p = await conSegundoFactor('Ficticia Trece');
    const ahora = new Date(Date.now() + 60_000);
    const paso1 = await entrar(p.email, CLAVE, undefined, ahora);
    if (!paso1.ok) throw new Error(paso1.message);
    expect(paso1.data).toMatchObject({ secondFactorPending: true, deviceMark: null });
    expect(paso1.data.expiresAt.getTime() - ahora.getTime()).toBe(10 * 60_000);
    expect(await findSession(paso1.data.token, ahora)).toBeNull();
    expect(await completeSecondFactor(paso1.data.token, '000000', cabeceras(), ahora)).toMatchObject({ ok: false, code: 'codigo' });
    expect(await completeSecondFactor('token-inventado', codigo(p.secret, ahora), cabeceras(), ahora)).toMatchObject({ ok: false, code: 'paso_vencido' });
    const paso2 = await completeSecondFactor(paso1.data.token, codigo(p.secret, ahora), cabeceras(), ahora);
    if (!paso2.ok) throw new Error(paso2.message);
    expect(paso2.data.token).not.toBe(paso1.data.token);
    expect(paso2.data.secondFactorPending).toBe(false);
    expect((await findSession(paso2.data.token, ahora))?.user.id).toBe(p.id);
    expect(await findSession(paso1.data.token, ahora)).toBeNull();
    // El mismo código no sirve dos veces, ni siquiera con otra contraseña correcta de por medio.
    const otra = await entrar(p.email, CLAVE, undefined, ahora);
    if (!otra.ok) throw new Error(otra.message);
    expect(await completeSecondFactor(otra.data.token, codigo(p.secret, ahora), cabeceras(), ahora)).toMatchObject({ ok: false, code: 'codigo' });
    // El paso siguiente (reloj apenas adelantado) sí.
    expect((await completeSecondFactor(otra.data.token, codigo(p.secret, ahora, 1), cabeceras(), ahora)).ok).toBe(true);
  });

  it('la sesión pendiente vence a los 10 minutos y un código viejo no sirve', async () => {
    const p = await conSegundoFactor('Ficticia Catorce');
    const ahora = new Date(Date.now() + 120_000);
    const paso1 = await entrar(p.email, CLAVE, undefined, ahora);
    if (!paso1.ok) throw new Error(paso1.message);
    const tarde = new Date(ahora.getTime() + 11 * 60_000);
    expect(await completeSecondFactor(paso1.data.token, codigo(p.secret, tarde), cabeceras(), tarde)).toMatchObject({ ok: false, code: 'paso_vencido' });
    const paso1b = await entrar(p.email, CLAVE, undefined, ahora);
    if (!paso1b.ok) throw new Error(paso1b.message);
    expect(await completeSecondFactor(paso1b.data.token, codigo(p.secret, ahora, -3), cabeceras(), ahora)).toMatchObject({ ok: false, code: 'codigo' });
  });

  it('un código de recuperación entra una sola vez', async () => {
    const p = await conSegundoFactor('Ficticia Quince');
    const [paso1, paso1b] = [await entrar(p.email), await entrar(p.email)];
    if (!paso1.ok || !paso1b.ok) throw new Error('no entró');
    const r = await completeSecondFactor(paso1.data.token, p.recovery[0]!.toUpperCase().replace('-', ' '), cabeceras());
    expect(r).toMatchObject({ ok: true, data: { usedRecoveryCode: true, recoveryLeft: 7 } });
    expect(await completeSecondFactor(paso1b.data.token, p.recovery[0]!, cabeceras())).toMatchObject({ ok: false, code: 'codigo' });
    expect((await completeSecondFactor(paso1b.data.token, p.recovery[1]!, cabeceras())).ok).toBe(true);
  });

  it('limita los intentos de código', async () => {
    const p = await conSegundoFactor('Ficticia Dieciseis');
    const paso1 = await entrar(p.email);
    if (!paso1.ok) throw new Error(paso1.message);
    // La activación ya gastó un intento: quedan cuatro.
    for (let i = 0; i < 4; i += 1) expect(await completeSecondFactor(paso1.data.token, `11111${i}`, cabeceras())).toMatchObject({ code: 'codigo' });
    expect(await completeSecondFactor(paso1.data.token, codigo(p.secret, new Date()), cabeceras())).toMatchObject({ ok: false, code: 'demasiados_intentos' });
    expect(await findSession(paso1.data.token)).toBeNull();
  });

  it('con una sesión robada no se puede adivinar la contraseña apagando el segundo paso ni regenerando códigos', async () => {
    const p = await conSegundoFactor('Ficticia Limite Clave');
    for (let i = 0; i < 4; i += 1) expect(await disableSecondFactor(p.actor, { password: `no-es-la-clave-000${i}`, code: '000000' })).toMatchObject({ fields: { password: expect.any(String) } });
    for (let i = 0; i < 4; i += 1) expect(await regenerateRecoveryCodes(p.actor, { password: `no-es-la-clave-100${i}`, code: '000000' })).toMatchObject({ fields: { password: expect.any(String) } });
    // Pasado el límite, ni la contraseña correcta con un código válido sirve hasta que pase la ventana.
    expect(await disableSecondFactor(p.actor, { password: CLAVE, code: p.recovery[0]! })).toMatchObject({ ok: false, code: 'demasiados_intentos' });
    expect(await regenerateRecoveryCodes(p.actor, { password: CLAVE, code: p.recovery[0]! })).toMatchObject({ ok: false, code: 'demasiados_intentos' });
    expect(await getSecondFactorStatus(p.actor.userId)).toMatchObject({ enabled: true, recoveryLeft: 8 });
  });

  it('apagarlo pide contraseña y código; la invitación con la opción explícita lo apaga si perdió el teléfono', async () => {
    const p = await conSegundoFactor('Ficticia Diecisiete');
    expect(await disableSecondFactor(p.actor, { password: 'no-es-la-clave-0000', code: p.recovery[0]! })).toMatchObject({ ok: false, fields: { password: expect.any(String) } });
    expect(await disableSecondFactor(p.actor, { password: CLAVE, code: '000000' })).toMatchObject({ ok: false, fields: { code: expect.any(String) } });
    expect((await disableSecondFactor(p.actor, { password: CLAVE, code: p.recovery[0]! })).ok).toBe(true);
    expect(await entrar(p.email)).toMatchObject({ ok: true, data: { secondFactorPending: false } });

    const q = await conSegundoFactor('Ficticia Dieciocho');
    // Una invitación común no saltea el segundo paso.
    const comun = await inviteUser(null, { email: q.email, name: 'Ficticia Dieciocho' });
    if (!comun.ok) throw new Error(comun.message);
    expect(await acceptInvite(tokenDe(comun.data.path), 'una frase nueva y distinta')).toMatchObject({ ok: true, data: { secondFactor: true } });
    expect(await entrar(q.email, 'una frase nueva y distinta')).toMatchObject({ ok: true, data: { secondFactorPending: true } });
    // La del servidor, con la opción explícita, sí.
    const rescate = await inviteUser(null, { email: q.email, name: 'Ficticia Dieciocho' }, { resetSecondFactor: true });
    if (!rescate.ok) throw new Error(rescate.message);
    expect(await getSecondFactorStatus(q.id)).toMatchObject({ enabled: false, recoveryLeft: 0 });
    expect(await acceptInvite(tokenDe(rescate.data.path), 'otra frase nueva y distinta')).toMatchObject({ ok: true, data: { secondFactor: false } });
    expect(await entrar(q.email, 'otra frase nueva y distinta')).toMatchObject({ ok: true, data: { secondFactorPending: false } });
    expect((await verifySecondFactor(q.id, codigo(q.secret, new Date()))).ok).toBe(false);
  });
});
