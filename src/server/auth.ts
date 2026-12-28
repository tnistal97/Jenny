// Entrada al panel: ingreso con contraseña (y segundo paso, si está activado), sesiones y los guardias que
// usan páginas, acciones y rutas.
import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, isNull, lt, ne, sql } from 'drizzle-orm';
import { cookies, headers as requestHeaders } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { adminSessions, adminUsers } from '@/db/schema';
import type { AdminRole } from '@/domain/estados';
import { fail, ok, type Result } from '@/domain/resultado';
import { audit, type Actor } from './auditoria';
import { env, panelReady } from './env';
import { hit } from './limites';
import { hashIp, isSameOrigin } from './peticion';
import { acceptInvite, changePassword, Ocupado, RELLENO, hashPassword, hashToken, needsRehash, newToken, verifyPassword, verifySecondFactor } from './usuarios';

const DIA = 86_400_000;
/** Sin uso durante 30 días, la sesión vence. Con uso se renueva, hasta 90 días desde que se abrió. */
export const SESSION_IDLE_DAYS = 30;
export const SESSION_MAX_DAYS = 90;
/** Tiempo para escribir el código del segundo paso después de la contraseña. */
export const SECOND_FACTOR_MINUTES = 10;
const VENTANA_SEGUNDOS = 15 * 60;
const INTENTOS_POR_IP = 20;
const INTENTOS_POR_CUENTA = 8;

export const LOGIN_PATH = '/panel/ingresar';
export const SECOND_FACTOR_PATH = '/panel/ingresar/codigo';
const MENSAJE_INCORRECTO = 'El email o la contraseña no coinciden.';
const MENSAJE_LIMITE = 'Hubo demasiados intentos. Esperá unos minutos y volvé a probar.';
const MENSAJE_PASO_VENCIDO = 'Pasó demasiado tiempo. Ingresá de nuevo con tu contraseña.';

export interface Session {
  id: string;
  user: { id: string; name: string; email: string; role: AdminRole; /** Tiene activado el segundo paso. */ secondFactor: boolean };
  /** Listo para pasar a los servicios que escriben. */
  actor: Actor;
  createdAt: Date;
  expiresAt: Date;
}

// ───────────────────────── sesiones (sin Next: se prueban contra la base) ─────────────────────────

const vencimiento = (createdAt: Date, now: Date) => new Date(Math.min(now.getTime() + SESSION_IDLE_DAYS * DIA, createdAt.getTime() + SESSION_MAX_DAYS * DIA));

/** `mfaPending`: pasó la contraseña y falta el código. Dura 10 minutos y no abre nada. */
export async function createSession(userId: string, userAgent: string | null, now = new Date(), mfaPending = false): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const expiresAt = mfaPending ? new Date(now.getTime() + SECOND_FACTOR_MINUTES * 60_000) : vencimiento(now, now);
  const db = getDb();
  await db.delete(adminSessions).where(and(eq(adminSessions.userId, userId), lt(adminSessions.expiresAt, now)));
  await db.insert(adminSessions).values({ userId, tokenHash: hashToken(token), mfaPending, userAgent: userAgent?.slice(0, 300) ?? null, createdAt: now, lastSeenAt: now, expiresAt });
  return { token, expiresAt };
}

/**
 * Busca la sesión de un token. Una sesión a la que le falta el segundo paso no cuenta. Si pasó más de una
 * hora desde el último uso, corre el vencimiento.
 */
export async function findSession(token: string, now = new Date()): Promise<Session | null> {
  if (!token || token.length > 100) return null;
  const db = getDb();
  const [row] = await db
    .select({ id: adminSessions.id, createdAt: adminSessions.createdAt, lastSeenAt: adminSessions.lastSeenAt, expiresAt: adminSessions.expiresAt, userId: adminUsers.id, name: adminUsers.name, email: adminUsers.email, role: adminUsers.role, totpEnabledAt: adminUsers.totpEnabledAt })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .where(and(eq(adminSessions.tokenHash, hashToken(token)), eq(adminSessions.mfaPending, false), gt(adminSessions.expiresAt, now), isNull(adminUsers.disabledAt)));
  if (!row) return null;
  let expiresAt = row.expiresAt;
  if (now.getTime() - row.lastSeenAt.getTime() > 3_600_000) {
    expiresAt = vencimiento(row.createdAt, now);
    await db.update(adminSessions).set({ lastSeenAt: now, expiresAt }).where(eq(adminSessions.id, row.id));
  }
  return { id: row.id, user: { id: row.userId, name: row.name, email: row.email, role: row.role, secondFactor: row.totpEnabledAt !== null }, actor: { userId: row.userId, name: row.name }, createdAt: row.createdAt, expiresAt };
}

// ───────────────────────── dispositivo conocido ─────────────────────────

// El límite por cuenta frena a quien prueba contraseñas, pero solo con eso un tercero podría dejar a Jenny
// afuera con mandar intentos fallidos sin parar. Por eso, un celular que ya entró bien alguna vez guarda una
// marca firmada y tiene su propio contador: lo que hagan otros con el email de Jenny no lo bloquea. Y si aun
// así quedara afuera, la invitación emitida desde el servidor no pasa por este límite.
const firmar = (userId: string, nonce: string) => createHmac('sha256', env().APP_SECRET).update(`dispositivo|${userId}|${nonce}`).digest('base64url');
const newDeviceMark = (userId: string) => {
  const nonce = randomBytes(12).toString('base64url');
  return `${nonce}.${firmar(userId, nonce)}`;
};
function isKnownDevice(mark: string | undefined, userId: string): boolean {
  const [nonce, firma] = (mark ?? '').split('.');
  if (!nonce || !firma || nonce.length > 40) return false;
  const esperada = Buffer.from(firmar(userId, nonce));
  const recibida = Buffer.from(firma);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

// ───────────────────────── ingreso ─────────────────────────

const loginSchema = z.object({ email: z.string().trim().toLowerCase().min(3).max(160), password: z.string().min(1).max(200) });
const cuentaKey = (email: string) => createHmac('sha256', env().APP_SECRET).update(`cuenta|${email}`).digest('base64url').slice(0, 22);

export interface Authenticated {
  token: string; expiresAt: Date; user: { id: string; name: string };
  /** true: la sesión todavía no abre nada; falta el código (completeSecondFactor). */
  secondFactorPending: boolean;
  /** Marca de dispositivo conocido para guardar. Solo con el ingreso completo. */
  deviceMark: string | null;
}

/**
 * Comprueba email y contraseña y abre una sesión. Responde lo mismo y tarda lo mismo exista o no el email.
 * `deviceMark` es la marca de dispositivo conocido que haya traído el navegador.
 */
export async function authenticate(input: unknown, headers: Headers, deviceMark?: string, now = new Date()): Promise<Result<Authenticated>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return fail('credenciales', MENSAJE_INCORRECTO);
  const { email, password } = parsed.data;
  const cuenta = cuentaKey(email);

  // De cada bloqueo se anota el primer intento: los demás no dicen nada nuevo y llenarían el registro.
  const porIp = await hit(`ingreso:ip:${hashIp(headers, now)}`, INTENTOS_POR_IP, VENTANA_SEGUNDOS);
  if (!porIp.allowed) {
    if (porIp.count === INTENTOS_POR_IP + 1) await audit({ actor: null, action: 'ingreso.bloqueado', detail: { por: 'ip', cuenta } });
    return fail('demasiados_intentos', MENSAJE_LIMITE);
  }
  const db = getDb();
  const [user] = await db.select().from(adminUsers).where(eq(sql`lower(${adminUsers.email})`, email));
  const conocido = !!user && isKnownDevice(deviceMark, user.id);
  const contador = conocido ? `ingreso:dispositivo:${hashToken(deviceMark!).slice(0, 22)}` : `ingreso:cuenta:${cuenta}`;
  const porCuenta = await hit(contador, INTENTOS_POR_CUENTA, VENTANA_SEGUNDOS);
  if (!porCuenta.allowed) {
    if (porCuenta.count === INTENTOS_POR_CUENTA + 1) await audit({ actor: null, action: 'ingreso.bloqueado', detail: { por: conocido ? 'dispositivo' : 'cuenta', cuenta } });
    return fail('demasiados_intentos', MENSAJE_LIMITE);
  }

  const coincide = await verifyPassword(password, user?.passwordHash ?? RELLENO).catch((e: unknown) => { if (e instanceof Ocupado) return null; throw e; });
  if (coincide === null) return fail('demasiados_intentos', MENSAJE_LIMITE);
  if (!user || !user.passwordHash || user.disabledAt || !coincide) {
    await audit({ actor: null, action: 'ingreso.fallido', detail: { cuenta } });
    return fail('credenciales', MENSAJE_INCORRECTO);
  }
  if (needsRehash(user.passwordHash)) await db.update(adminUsers).set({ passwordHash: await hashPassword(password) }).where(eq(adminUsers.id, user.id));

  const actor = { userId: user.id, name: user.name };
  if (user.totpEnabledAt) {
    const sesion = await createSession(user.id, headers.get('user-agent'), now, true);
    await audit({ actor, action: 'ingreso.falta_codigo' });
    return ok({ ...sesion, user: { id: user.id, name: user.name }, secondFactorPending: true, deviceMark: null });
  }
  await db.update(adminUsers).set({ lastLoginAt: now }).where(eq(adminUsers.id, user.id));
  const sesion = await createSession(user.id, headers.get('user-agent'), now);
  await audit({ actor, action: 'ingreso.correcto', detail: { dispositivoConocido: conocido } });
  return ok({ ...sesion, user: { id: user.id, name: user.name }, secondFactorPending: false, deviceMark: conocido ? deviceMark! : newDeviceMark(user.id) });
}

/**
 * Segundo paso: cambia la sesión pendiente por una completa, con un token nuevo. El código puede ser el de
 * la aplicación o uno de recuperación.
 */
export async function completeSecondFactor(pendingToken: string, code: string, headers: Headers, now = new Date()): Promise<Result<Authenticated & { recoveryLeft: number; usedRecoveryCode: boolean }>> {
  const db = getDb();
  const [pendiente] = await db
    .select({ id: adminSessions.id, userId: adminUsers.id, name: adminUsers.name })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .where(and(eq(adminSessions.tokenHash, hashToken(pendingToken || '-')), eq(adminSessions.mfaPending, true), gt(adminSessions.expiresAt, now), isNull(adminUsers.disabledAt)));
  if (!pendiente) return fail('paso_vencido', MENSAJE_PASO_VENCIDO);
  const actor = { userId: pendiente.userId, name: pendiente.name };
  const codigo = await verifySecondFactor(pendiente.userId, code, now);
  if (!codigo.ok) {
    await audit({ actor, action: codigo.code === 'demasiados_intentos' ? 'ingreso.bloqueado' : 'ingreso.codigo_fallido', detail: { por: 'codigo' } });
    return codigo;
  }
  // Se consume la sesión pendiente: si dos pedidos llegan juntos con el mismo código, entra uno solo.
  const [consumida] = await db.delete(adminSessions).where(and(eq(adminSessions.id, pendiente.id), eq(adminSessions.mfaPending, true))).returning({ id: adminSessions.id });
  if (!consumida) return fail('paso_vencido', MENSAJE_PASO_VENCIDO);
  await db.update(adminUsers).set({ lastLoginAt: now }).where(eq(adminUsers.id, pendiente.userId));
  const sesion = await createSession(pendiente.userId, headers.get('user-agent'), now);
  await audit({ actor, action: 'ingreso.correcto', detail: { segundoPaso: codigo.data.method, codigosDeRecuperacionRestantes: codigo.data.recoveryLeft } });
  return ok({
    ...sesion, user: { id: pendiente.userId, name: pendiente.name }, secondFactorPending: false, deviceMark: newDeviceMark(pendiente.userId),
    recoveryLeft: codigo.data.recoveryLeft, usedRecoveryCode: codigo.data.method === 'recuperacion',
  });
}

// ───────────────────────── cookies (Next) ─────────────────────────

// Con https la cookie lleva el prefijo __Host-: el navegador solo la acepta con Secure, sin Domain y con
// Path=/, así que un subdominio no puede pisarla. En http local se usa el equivalente sin prefijo.
const seguro = () => env().SITE_URL.startsWith('https://');
const SESION = () => (seguro() ? '__Host-sesion' : 'sesion');
const DISPOSITIVO = () => (seguro() ? '__Host-dispositivo' : 'dispositivo');
const opciones = (maxAge: number) => ({ httpOnly: true, secure: seguro(), sameSite: 'lax' as const, path: '/', maxAge });

async function abrir(a: Authenticated) {
  const jar = await cookies();
  // La cookie completa dura hasta el tope absoluto: los 30 días sin uso los hace cumplir la base en cada
  // pedido (un componente de servidor no puede reescribir cookies: el vencimiento deslizante no puede vivir en ella).
  jar.set(SESION(), a.token, opciones(a.secondFactorPending ? SECOND_FACTOR_MINUTES * 60 : SESSION_MAX_DAYS * 86_400));
  if (a.deviceMark) jar.set(DISPOSITIVO(), a.deviceMark, opciones(365 * 86_400));
}

/**
 * Para la Server Action del formulario de ingreso. `headers` son los del pedido (`await headers()`).
 * Con `secondFactor: true` todavía no entró: hay que mandarla a SECOND_FACTOR_PATH y llamar a loginSecondFactor.
 */
export async function login(input: unknown, headers: Headers): Promise<Result<{ name: string; secondFactor: boolean }>> {
  const jar = await cookies();
  const r = await authenticate(input, headers, jar.get(DISPOSITIVO())?.value);
  if (!r.ok) return r;
  await abrir(r.data);
  return ok({ name: r.data.user.name, secondFactor: r.data.secondFactorPending });
}

/** Para la Server Action de la pantalla del código. `recoveryLeft` sirve para avisar si quedan pocos códigos de recuperación. */
export async function loginSecondFactor(code: string, headers: Headers): Promise<Result<{ name: string; recoveryLeft: number; usedRecoveryCode: boolean }>> {
  const jar = await cookies();
  const r = await completeSecondFactor(jar.get(SESION())?.value ?? '', code, headers);
  if (!r.ok) return r;
  await abrir(r.data);
  return ok({ name: r.data.user.name, recoveryLeft: r.data.recoveryLeft, usedRecoveryCode: r.data.usedRecoveryCode });
}

/** Para la pantalla del código: true si hay una contraseña ya comprobada esperando el segundo paso. */
export async function hasPendingSecondFactor(now = new Date()): Promise<boolean> {
  const token = (await cookies()).get(SESION())?.value;
  if (!token) return false;
  const [row] = await getDb().select({ id: adminSessions.id }).from(adminSessions)
    .where(and(eq(adminSessions.tokenHash, hashToken(token)), eq(adminSessions.mfaPending, true), gt(adminSessions.expiresAt, now)));
  return !!row;
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESION())?.value;
  if (token) {
    const [cerrada] = await getDb().delete(adminSessions).where(eq(adminSessions.tokenHash, hashToken(token))).returning({ userId: adminSessions.userId });
    if (cerrada) await audit({ actor: null, action: 'ingreso.salir', entity: 'admin_user', entityId: cerrada.userId });
  }
  jar.delete(SESION());
}

/** Sesión del pedido actual, o null. Se lee una sola vez por pedido aunque la pidan varias partes de la página. */
export const getSession = cache(async (): Promise<Session | null> => {
  if (!panelReady()) return null; // Sin base de datos no hay panel: el sitio público funciona igual.
  const token = (await cookies()).get(SESION())?.value;
  return token ? findSession(token) : null;
});

/** Donde se activa el segundo paso. Es lo primero que se hace al entrar: sin eso no abre el resto del panel. */
export const SETUP_PATH = '/panel/ingresar/activar';

/**
 * Primera línea de toda página del panel. Sin sesión completa manda a ingresar, y sin el segundo paso
 * activado, a activarlo. `duena`: la página muestra datos de clientas y `soporte` no la ve.
 */
export async function requireAdmin(options: { duena?: boolean; setup?: boolean } = {}): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(LOGIN_PATH);
  if (!session.user.secondFactor && !options.setup) redirect(SETUP_PATH);
  if (options.duena && session.user.role !== 'duena') redirect('/panel');
  return session;
}

/**
 * Para rutas de la API del panel. Sin sesión completa responde 401. Si se le pasa el pedido y no es de
 * lectura, exige además que venga del propio sitio.
 *   const auth = await requireAdminApi(request); if (!auth.ok) return auth.response;
 */
export async function requireAdminApi(request?: Request, options: { duena?: boolean; setup?: boolean } = {}): Promise<{ ok: true; session: Session } | { ok: false; response: Response }> {
  const rechazo = (status: number, code: string, message: string) => ({ ok: false as const, response: Response.json({ ok: false, error: { code, message } }, { status, headers: { 'cache-control': 'no-store' } }) });
  if (request && !['GET', 'HEAD'].includes(request.method) && !isSameOrigin(request.headers)) return rechazo(403, 'origen', 'Pedido no permitido.');
  const session = await getSession();
  if (!session) return rechazo(401, 'sin_sesion', 'Se cerró tu sesión. Ingresá de nuevo.');
  if (!session.user.secondFactor && !options.setup) return rechazo(403, 'falta_codigo', 'Primero activá el código de tu celular.');
  if (options.duena && session.user.role !== 'duena') return rechazo(403, 'sin_permiso', 'Tu acceso no incluye las consultas ni la agenda.');
  return { ok: true, session };
}

/**
 * Elige la contraseña con el enlace de invitación y deja a la persona adentro. Si tiene el segundo paso
 * activado, la invitación no lo saltea: `secondFactor: true` y sigue en SECOND_FACTOR_PATH.
 */
export async function acceptInvitation(token: string, password: string): Promise<Result<{ name: string; secondFactor: boolean }>> {
  const headers = await requestHeaders();
  if (!(await hit(`invitacion:ip:${hashIp(headers)}`, INTENTOS_POR_IP, VENTANA_SEGUNDOS)).allowed) return fail('demasiados_intentos', MENSAJE_LIMITE);
  const r = await acceptInvite(token, password);
  if (!r.ok) return r;
  const { userId, name, secondFactor } = r.data;
  const sesion = await createSession(userId, headers.get('user-agent'), new Date(), secondFactor);
  await abrir({ ...sesion, user: { id: userId, name }, secondFactorPending: secondFactor, deviceMark: secondFactor ? null : newDeviceMark(userId) });
  return ok({ name, secondFactor });
}

/** Cambia la contraseña de quien está en el panel. Cierra sus demás sesiones; la actual sigue abierta. */
export async function changeOwnPassword(input: { current: string; next: string }): Promise<Result> {
  const session = await requireAdmin();
  if (!(await hit(`contrasena:${session.user.id}`, INTENTOS_POR_CUENTA, VENTANA_SEGUNDOS)).allowed) return fail('demasiados_intentos', MENSAJE_LIMITE);
  return changePassword(session.actor, input, session.id);
}

// ───────────────────────── sesiones abiertas ─────────────────────────

export interface OpenSession { id: string; device: string; createdAt: Date; lastSeenAt: Date; current: boolean }

/** "Safari en iPhone": lo justo para reconocer el dispositivo en la lista. */
export function describeDevice(userAgent: string | null): string {
  const ua = userAgent ?? '';
  const equipo = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : null;
  const navegador = /Edg\//.test(ua) ? 'Edge' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : null;
  return navegador && equipo ? `${navegador} en ${equipo}` : (navegador ?? equipo ?? 'Dispositivo sin identificar');
}

export async function listSessions(session: Session, now = new Date()): Promise<OpenSession[]> {
  const rows = await getDb().select().from(adminSessions)
    .where(and(eq(adminSessions.userId, session.user.id), eq(adminSessions.mfaPending, false), gt(adminSessions.expiresAt, now)))
    .orderBy(desc(adminSessions.lastSeenAt));
  return rows.map((r) => ({ id: r.id, device: describeDevice(r.userAgent), createdAt: r.createdAt, lastSeenAt: r.lastSeenAt, current: r.id === session.id }));
}

/** Cierra una sesión propia (otro celular, una computadora prestada). */
export async function revokeSession(session: Session, sessionId: string): Promise<Result> {
  if (!z.uuid().safeParse(sessionId).success) return fail('no_encontrado', 'Esa sesión ya estaba cerrada.');
  const [cerrada] = await getDb().delete(adminSessions).where(and(eq(adminSessions.id, sessionId), eq(adminSessions.userId, session.user.id))).returning({ id: adminSessions.id });
  if (!cerrada) return fail('no_encontrado', 'Esa sesión ya estaba cerrada.');
  await audit({ actor: session.actor, action: 'sesion.cerrar', entity: 'admin_session', entityId: sessionId });
  return ok(undefined);
}

/** Cierra todas las sesiones propias menos la actual. */
export async function revokeOtherSessions(session: Session): Promise<Result<{ closed: number }>> {
  const cerradas = await getDb().delete(adminSessions).where(and(eq(adminSessions.userId, session.user.id), ne(adminSessions.id, session.id))).returning({ id: adminSessions.id });
  await audit({ actor: session.actor, action: 'sesion.cerrar_todas', detail: { cantidad: cerradas.length } });
  return ok({ closed: cerradas.length });
}
