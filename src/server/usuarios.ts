// Personas que entran al panel: contraseñas, invitaciones y altas. No depende de Next: lo usa también
// scripts/admin-invite.ts, que corre en el servidor empaquetado con esbuild.
import 'server-only';
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { and, asc, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { adminInvites, adminSessions, adminUsers } from '@/db/schema';
import { ADMIN_ROLES, type AdminRole } from '@/domain/estados';
import { fail, fromIssues, ok, type Result } from '@/domain/resultado';
import { audit, type Actor } from './auditoria';
import { env } from './env';
import { hit } from './limites';

// ───────────────────────── contraseñas ─────────────────────────

// Formato: scrypt$v1$<log2 N>$<r>$<p>$<sal>$<clave>. Los parámetros viajan con cada contraseña: si se
// sube el costo, las viejas siguen entrando y se vuelven a calcular en el próximo ingreso.
const COSTO = { logN: 15, r: 8, p: 3 } as const;
const LARGO_CLAVE = 32;
export const PASSWORD_MIN = 12;
const PASSWORD_MAX = 200;

/** Hay demasiadas contraseñas esperando turno. */
export class Ocupado extends Error {}
// Cada contraseña cuesta, a propósito, un cuarto de segundo de procesador. Van de a dos: probar muchas a la vez no frena el sitio.
let enCurso = 0;
const cola: Array<() => void> = [];
async function conTurno<T>(hacer: () => Promise<T>): Promise<T> {
  if (enCurso >= 2) {
    if (cola.length >= 20) throw new Ocupado('demasiados ingresos a la vez');
    await new Promise<void>((seguir) => { cola.push(seguir); });
  } else enCurso++;
  try { return await hacer(); } finally { const siguiente = cola.shift(); if (siguiente) siguiente(); else enCurso--; }
}

const derivar = (password: string, salt: Buffer, c: { logN: number; r: number; p: number }) =>
  conTurno(() => new Promise<Buffer>((resolve, reject) => {
    // scrypt usa 128 · N · r bytes: con N = 2^15 y r = 8 son 32 MB, justo el tope por defecto de Node.
    scrypt(password.normalize('NFKC'), salt, LARGO_CLAVE, { N: 2 ** c.logN, r: c.r, p: c.p, maxmem: 256 * 2 ** c.logN * c.r }, (error, key) =>
      error ? reject(error) : resolve(key));
  }));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derivar(password, salt, COSTO);
  return `scrypt$v1$${COSTO.logN}$${COSTO.r}$${COSTO.p}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

function leerHash(stored: string) {
  const [algoritmo, version, logN, r, p, salt, key] = stored.split('$');
  if (algoritmo !== 'scrypt' || version !== 'v1' || !salt || !key) return null;
  const c = { logN: Number(logN), r: Number(r), p: Number(p) };
  // Un valor disparatado en la base no tiene que poder agotar la memoria del servidor.
  if (!Number.isInteger(c.logN) || c.logN < 10 || c.logN > 18 || !Number.isInteger(c.r) || c.r < 1 || c.r > 16 || !Number.isInteger(c.p) || c.p < 1 || c.p > 8) return null;
  return { c, salt: Buffer.from(salt, 'base64url'), key: Buffer.from(key, 'base64url') };
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const h = leerHash(stored);
  if (!h || password.length > PASSWORD_MAX) return false;
  const key = await derivar(password, h.salt, h.c);
  return key.length === h.key.length && timingSafeEqual(key, h.key);
}

/** true si se guardó con un costo menor al actual. */
export function needsRehash(stored: string): boolean {
  const h = leerHash(stored);
  return !h || h.c.logN < COSTO.logN || h.c.r < COSTO.r || h.c.p < COSTO.p;
}

/**
 * Con un email que no existe se verifica igual contra esta contraseña de relleno, que nadie conoce y no abre nada: la
 * respuesta tarda lo mismo. Está fija para que también tarde lo mismo la primera vez.
 */
export const RELLENO = 'scrypt$v1$15$8$3$NDZwRb-BFGBmC4pRCYxiGw$wjyNmFOw3rUSsScoaoCavCrA07BhA7m9vsbF_i0PPrs';

const plano = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const SITIO = ['jennyrojas', 'jenny', 'rojas', 'makeup', 'maquillaje', 'maquilladora', 'panel', 'admin'];
const COMUNES = ['contrasena', 'contrasenia', 'password', 'clave', 'secreto', 'bienvenida', 'bienvenido', 'argentina', 'teamo', 'iloveyou', 'letmein', 'dragon'];
const TECLADO = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz'];

/** Saca las corridas de 4 o más caracteres seguidos del abecedario, de los números o del teclado, en los dos sentidos. */
function sinSecuencias(v: string): string {
  const filas = [...TECLADO, ...TECLADO.map((f) => [...f].reverse().join(''))];
  let out = '';
  let i = 0;
  while (i < v.length) {
    let largo = 1;
    for (const fila of filas) {
      let n = 1;
      const desde = fila.indexOf(v[i]!);
      if (desde < 0) continue;
      while (i + n < v.length && desde + n < fila.length && fila[desde + n] === v[i + n]) n += 1;
      largo = Math.max(largo, n);
    }
    if (largo < 4) out += v.slice(i, i + largo);
    i += largo;
  }
  return out;
}

export const PASSWORD_OBVIA = 'Esa contraseña es fácil de adivinar: se apoya en tu nombre, en el del sitio o en una secuencia. Probá con una frase de tres o cuatro palabras que solo vos conozcas.';

/**
 * Devuelve el motivo del rechazo, o null si la contraseña sirve. No pide símbolos ni mayúsculas: pide largo
 * y que, sacando lo que cualquiera probaría primero (su nombre, el sitio, secuencias, repeticiones, años),
 * todavía quede algo propio.
 */
export function passwordProblem(password: string, persona: { name?: string | null; email?: string | null } = {}): string | null {
  if (password.length < PASSWORD_MIN) return `Tiene que tener al menos ${PASSWORD_MIN} caracteres. Una frase corta funciona muy bien.`;
  if (password.length > PASSWORD_MAX) return `Es demasiado larga: el máximo es de ${PASSWORD_MAX} caracteres.`;
  const propias = [...plano(persona.name ?? '').split(/[^a-z0-9]+/), ...plano(persona.email ?? '').split(/[^a-z0-9]+/)].filter((p) => p.length >= 3 && !['com', 'gmail', 'hotmail', 'outlook', 'yahoo', 'example'].includes(p));
  let resto = plano(password);
  for (const palabra of [plano(persona.email ?? '').trim(), ...propias, ...SITIO, ...COMUNES].filter(Boolean).sort((a, b) => b.length - a.length)) resto = resto.split(palabra).join('');
  resto = sinSecuencias(resto.replace(/(19|20)\d\d/g, '')).replace(/(.)\1+/g, '$1').replace(/(..+?)\1+/g, '$1');
  if (resto.length < 8 || new Set(resto).size < 5) return PASSWORD_OBVIA;
  return null;
}

// ───────────────────────── tokens ─────────────────────────

/** 256 bits al azar. A la base va solo su SHA-256: quien lea la base no puede usarlo. */
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// ───────────────────────── invitaciones ─────────────────────────

export const INVITE_HOURS = 72;
const emailSchema = z.email('Revisá el email').max(160).transform((v) => v.trim().toLowerCase());
const personaSchema = z.object({ email: emailSchema, name: z.string().trim().min(2, 'Escribí el nombre').max(80), role: z.enum(ADMIN_ROLES).default('duena') });

/** La clave va después de «#»: el navegador no la manda al servidor y no queda en los registros del alojamiento. */
export const invitePath = (token: string) => `/panel/invitacion/#${token}`;

/** Crea el enlace de un solo uso para elegir la contraseña. Anula los enlaces anteriores de esa persona. */
export async function createInvite(userId: string, now = new Date()): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const expiresAt = new Date(now.getTime() + INVITE_HOURS * 3_600_000);
  await getDb().transaction(async (tx) => {
    await tx.delete(adminInvites).where(and(eq(adminInvites.userId, userId), isNull(adminInvites.usedAt)));
    await tx.insert(adminInvites).values({ userId, tokenHash: hashToken(token), expiresAt });
  });
  return { token, expiresAt };
}

const INVITACION_INVALIDA = 'Este enlace ya se usó o venció. Pedí uno nuevo.';

/** Para mostrar la pantalla de la invitación: a quién le corresponde, si todavía sirve. */
export async function getInvite(token: string, now = new Date()): Promise<Result<{ name: string; email: string; expiresAt: Date }>> {
  const [row] = await getDb()
    .select({ name: adminUsers.name, email: adminUsers.email, expiresAt: adminInvites.expiresAt })
    .from(adminInvites)
    .innerJoin(adminUsers, eq(adminUsers.id, adminInvites.userId))
    .where(and(eq(adminInvites.tokenHash, hashToken(token)), isNull(adminInvites.usedAt), gt(adminInvites.expiresAt, now), isNull(adminUsers.disabledAt)));
  return row ? ok(row) : fail('invitacion_invalida', INVITACION_INVALIDA);
}

/**
 * Elige la contraseña con una invitación. El enlace se consume en la misma operación que lo comprueba: dos
 * pedidos simultáneos no pueden usarlo dos veces. Cierra todas las sesiones que hubiera.
 */
export async function acceptInvite(token: string, password: string, now = new Date()): Promise<Result<{ userId: string; name: string; secondFactor: boolean }>> {
  const invitacion = await getInvite(token, now);
  if (!invitacion.ok) return invitacion;
  const problema = passwordProblem(password, invitacion.data);
  if (problema) return fail('validacion', problema, { password: problema });
  const passwordHash = await hashPassword(password);
  return getDb().transaction(async (tx) => {
    const [usada] = await tx
      .update(adminInvites)
      .set({ usedAt: now })
      .where(and(eq(adminInvites.tokenHash, hashToken(token)), isNull(adminInvites.usedAt), gt(adminInvites.expiresAt, now)))
      .returning({ userId: adminInvites.userId });
    if (!usada) return fail('invitacion_invalida', INVITACION_INVALIDA);
    const [user] = await tx.update(adminUsers).set({ passwordHash }).where(and(eq(adminUsers.id, usada.userId), isNull(adminUsers.disabledAt))).returning();
    if (!user) return fail('invitacion_invalida', INVITACION_INVALIDA);
    await tx.delete(adminSessions).where(eq(adminSessions.userId, user.id));
    await audit({ actor: { userId: user.id, name: user.name }, action: 'usuario.elegir_contrasena', entity: 'admin_user', entityId: user.id }, tx);
    return ok({ userId: user.id, name: user.name, secondFactor: user.totpEnabledAt !== null });
  });
}

// ───────────────────────── personas con acceso ─────────────────────────

export interface AdminUserSummary {
  id: string; email: string; name: string; role: AdminRole;
  /** false: todavía no eligió su contraseña. */
  hasPassword: boolean;
  disabled: boolean; lastLoginAt: Date | null; createdAt: Date;
  secondFactor: boolean;
  /** Tiene una invitación sin usar y vigente. */
  pendingInvite: boolean;
}

export async function listUsers(now = new Date()): Promise<AdminUserSummary[]> {
  const rows = await getDb()
    .select({
      id: adminUsers.id, email: adminUsers.email, name: adminUsers.name, role: adminUsers.role, passwordHash: adminUsers.passwordHash,
      totpEnabledAt: adminUsers.totpEnabledAt, disabledAt: adminUsers.disabledAt, lastLoginAt: adminUsers.lastLoginAt, createdAt: adminUsers.createdAt,
      pendingInvite: sql<boolean>`exists (select 1 from admin_invites i where i.user_id = admin_users.id and i.used_at is null and i.expires_at > ${now})`,
    })
    .from(adminUsers)
    .orderBy(asc(adminUsers.createdAt));
  return rows.map(({ passwordHash, disabledAt, totpEnabledAt, ...r }) => ({ ...r, hasPassword: passwordHash !== null, disabled: disabledAt !== null, secondFactor: totpEnabledAt !== null }));
}

/**
 * Da de alta a una persona (o busca la que ya existe con ese email) y le crea una invitación. Sirve para
 * el alta y para recuperar la contraseña. `actor` es null cuando lo corre el equipo desde la consola.
 */
export async function inviteUser(
  actor: Actor | null, input: { email: string; name: string; role?: AdminRole }, options: { resetSecondFactor?: boolean } = {}, now = new Date(),
): Promise<Result<{ userId: string; path: string; expiresAt: Date }>> {
  const parsed = personaSchema.safeParse(input);
  if (!parsed.success) return fromIssues(parsed.error.issues);
  const { email, name, role } = parsed.data;
  const db = getDb();
  let [user] = await db.select().from(adminUsers).where(eq(sql`lower(${adminUsers.email})`, email));
  if (user?.disabledAt) return fail('deshabilitada', 'Esa persona tiene el acceso deshabilitado. Habilitala antes de invitarla.');
  if (!user) [user] = await db.insert(adminUsers).values({ email, name, role }).returning();
  if (!user) throw new Error('No se pudo crear la persona');
  if (options.resetSecondFactor && user.totpEnabledAt) {
    // Perdió el teléfono: se apaga el segundo factor y se cierran sus sesiones. Solo desde la consola del servidor.
    await db.update(adminUsers).set(SIN_SEGUNDO_FACTOR).where(eq(adminUsers.id, user.id));
    await db.delete(adminSessions).where(eq(adminSessions.userId, user.id));
    await audit({ actor, action: 'usuario.apagar_segundo_factor', entity: 'admin_user', entityId: user.id, detail: { por: 'invitacion' } });
  }
  const { token, expiresAt } = await createInvite(user.id, now);
  await audit({ actor, action: 'usuario.invitar', entity: 'admin_user', entityId: user.id });
  return ok({ userId: user.id, path: invitePath(token), expiresAt });
}

/** Deshabilita o vuelve a habilitar a una persona. Nunca deja el panel sin nadie que pueda entrar. */
export async function setUserDisabled(actor: Actor, userId: string, disabled: boolean): Promise<Result> {
  return getDb().transaction(async (tx) => {
    // Se bloquean todas las filas: dos personas que se deshabilitan entre sí al mismo tiempo no dejan el panel vacío.
    const users = await tx.select().from(adminUsers).for('update');
    const user = users.find((u) => u.id === userId);
    if (!user) return fail('no_encontrado', 'No encontramos a esa persona.');
    if (disabled) {
      const quedan = users.filter((u) => u.id !== userId && !u.disabledAt && u.passwordHash);
      if (quedan.length === 0) return fail('ultima_persona', 'Tiene que quedar al menos una persona que pueda entrar al panel.');
      await tx.delete(adminSessions).where(eq(adminSessions.userId, userId));
      await tx.delete(adminInvites).where(and(eq(adminInvites.userId, userId), isNull(adminInvites.usedAt)));
    }
    await tx.update(adminUsers).set({ disabledAt: disabled ? new Date() : null }).where(eq(adminUsers.id, userId));
    await audit({ actor, action: disabled ? 'usuario.deshabilitar' : 'usuario.habilitar', entity: 'admin_user', entityId: userId }, tx);
    return ok(undefined);
  });
}

/** Cambia la contraseña de quien está en el panel y cierra sus demás sesiones. */
export async function changePassword(actor: Actor, input: { current: string; next: string }, keepSessionId: string | null): Promise<Result> {
  const db = getDb();
  const [user] = await db.select().from(adminUsers).where(and(eq(adminUsers.id, actor.userId), isNull(adminUsers.disabledAt)));
  if (!user?.passwordHash) return fail('no_encontrado', 'No encontramos tu cuenta.');
  if (!(await verifyPassword(input.current, user.passwordHash))) {
    await audit({ actor, action: 'usuario.cambiar_contrasena_fallido', entity: 'admin_user', entityId: user.id });
    return fail('validacion', 'Revisá los datos marcados.', { current: 'La contraseña actual no coincide.' });
  }
  const problema = passwordProblem(input.next, user);
  if (problema) return fail('validacion', 'Revisá los datos marcados.', { next: problema });
  if (input.next === input.current) return fail('validacion', 'Revisá los datos marcados.', { next: 'Elegí una contraseña distinta de la actual.' });
  const passwordHash = await hashPassword(input.next);
  await db.transaction(async (tx) => {
    await tx.update(adminUsers).set({ passwordHash }).where(eq(adminUsers.id, user.id));
    await tx.delete(adminSessions).where(and(eq(adminSessions.userId, user.id), keepSessionId ? ne(adminSessions.id, keepSessionId) : undefined));
    await tx.delete(adminInvites).where(and(eq(adminInvites.userId, user.id), isNull(adminInvites.usedAt)));
    await audit({ actor, action: 'usuario.cambiar_contrasena', entity: 'admin_user', entityId: user.id }, tx);
  });
  return ok(undefined);
}

// ───────────────────────── segundo factor (TOTP, RFC 6238) ─────────────────────────

const SIN_SEGUNDO_FACTOR = { totpSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: [] as string[] };
const PASO_SEGUNDOS = 30;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(bytes: Buffer): string {
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) ?? []).map((g) => BASE32[parseInt(g.padEnd(5, '0'), 2)]).join('');
}
export function base32Decode(text: string): Buffer {
  let bits = '';
  for (const c of text.toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += BASE32.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}

/** Código de 6 cifras de un paso de 30 segundos (HMAC-SHA1, lo que entienden todas las aplicaciones). */
export function totpCode(secret: Buffer, step: number): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', secret).update(contador).digest();
  const desde = mac[mac.length - 1]! & 0x0f;
  return String((mac.readUInt32BE(desde) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
export const totpStep = (now: Date) => Math.floor(now.getTime() / 1000 / PASO_SEGUNDOS);

// El secreto se guarda cifrado (AES-256-GCM) con una clave derivada de APP_SECRET y atado a la persona: una
// copia de la base sola no alcanza para generar códigos, y el secreto de una cuenta no sirve pegado en otra.
const claveCifrado = () => Buffer.from(hkdfSync('sha256', env().APP_SECRET, 'jenny-rojas', 'segundo-factor', 32));
function encryptSecret(secret: Buffer, userId: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', claveCifrado(), iv).setAAD(Buffer.from(userId));
  const data = Buffer.concat([cipher.update(secret), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join('.');
}
function decryptSecret(stored: string, userId: string): Buffer | null {
  const [version, iv, tag, data] = stored.split('.');
  if (version !== 'v1' || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', claveCifrado(), Buffer.from(iv, 'base64url')).setAAD(Buffer.from(userId)).setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]);
  } catch {
    return null;
  }
}

const normalizarCodigo = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, '');
const huellaRecuperacion = (code: string) => createHmac('sha256', env().APP_SECRET).update(`recuperacion|${normalizarCodigo(code)}`).digest('base64url');
const ALFABETO_RECUPERACION = 'abcdefghjkmnpqrstuvwxyz23456789';
function newRecoveryCodes(): string[] {
  const grupo = () => Array.from({ length: 5 }, () => ALFABETO_RECUPERACION[randomInt(ALFABETO_RECUPERACION.length)]).join('');
  return Array.from({ length: 8 }, () => `${grupo()}-${grupo()}`);
}

const CODIGO_INCORRECTO = 'El código no coincide. Fijate que sea el último que muestra la aplicación.';
const LIMITE_CODIGOS = 'Hubo demasiados intentos. Esperá unos minutos y volvé a probar.';

/** Un código de 6 cifras tiene un millón de valores: sin este freno se adivina probando. */
async function codigoPermitido(userId: string): Promise<boolean> {
  const corto = await hit(`codigo:${userId}`, 5, 15 * 60);
  const largo = await hit(`codigo-dia:${userId}`, 30, 86_400);
  return corto.allowed && largo.allowed;
}

/**
 * Valida un código de la aplicación (acepta el paso anterior y el siguiente, por relojes desfasados) o uno
 * de recuperación, y lo consume: el mismo no vuelve a servir. Cuenta el intento contra el límite.
 */
export async function verifySecondFactor(userId: string, code: string, now = new Date()): Promise<Result<{ method: 'totp' | 'recuperacion'; recoveryLeft: number }>> {
  if (!(await codigoPermitido(userId))) return fail('demasiados_intentos', LIMITE_CODIGOS);
  return getDb().transaction(async (tx) => {
    const [user] = await tx.select().from(adminUsers).where(eq(adminUsers.id, userId)).for('update');
    if (!user?.totpSecret || !user.totpEnabledAt) return fail('codigo', CODIGO_INCORRECTO);
    const limpio = code.replace(/\s/g, '');
    if (/^\d{6}$/.test(limpio)) {
      const secret = decryptSecret(user.totpSecret, user.id);
      const actual = totpStep(now);
      const step = secret && [actual, actual - 1, actual + 1].find((s) => s > (user.totpLastStep ?? 0) && timingSafeEqual(Buffer.from(totpCode(secret, s)), Buffer.from(limpio)));
      if (!step) return fail('codigo', CODIGO_INCORRECTO);
      await tx.update(adminUsers).set({ totpLastStep: step }).where(eq(adminUsers.id, user.id));
      return ok({ method: 'totp' as const, recoveryLeft: user.recoveryCodes.length });
    }
    const huella = huellaRecuperacion(code);
    if (normalizarCodigo(code).length !== 10 || !user.recoveryCodes.includes(huella)) return fail('codigo', CODIGO_INCORRECTO);
    const quedan = user.recoveryCodes.filter((h) => h !== huella);
    await tx.update(adminUsers).set({ recoveryCodes: quedan }).where(eq(adminUsers.id, user.id));
    return ok({ method: 'recuperacion' as const, recoveryLeft: quedan.length });
  });
}

/**
 * Primer paso para activar el segundo factor: genera el secreto y lo deja guardado sin activar. El enlace
 * otpauth:// abre Contraseñas en el iPhone (o cualquier aplicación de códigos); `secret` es para cargarlo a mano.
 */
export async function startSecondFactorSetup(actor: Actor): Promise<Result<{ secret: string; uri: string }>> {
  const db = getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, actor.userId));
  if (!user) return fail('no_encontrado', 'No encontramos tu cuenta.');
  if (user.totpEnabledAt) return fail('ya_activo', 'El segundo paso ya está activado.');
  const secret = randomBytes(20);
  await db.update(adminUsers).set({ totpSecret: encryptSecret(secret, user.id), totpLastStep: null }).where(eq(adminUsers.id, user.id));
  const texto = base32Encode(secret);
  const etiqueta = encodeURIComponent(`Jenny Rojas:${user.email}`);
  return ok({ secret: texto, uri: `otpauth://totp/${etiqueta}?secret=${texto}&issuer=${encodeURIComponent('Jenny Rojas')}&algorithm=SHA1&digits=6&period=${PASO_SEGUNDOS}` });
}

/** Segundo paso: con un código correcto queda activado. Devuelve, por única vez, los 8 códigos de recuperación. */
export async function confirmSecondFactorSetup(actor: Actor, code: string, now = new Date()): Promise<Result<{ recoveryCodes: string[] }>> {
  if (!(await codigoPermitido(actor.userId))) return fail('demasiados_intentos', LIMITE_CODIGOS);
  return getDb().transaction(async (tx) => {
    const [user] = await tx.select().from(adminUsers).where(eq(adminUsers.id, actor.userId)).for('update');
    if (!user?.totpSecret) return fail('sin_iniciar', 'Empezá de nuevo la activación.');
    if (user.totpEnabledAt) return fail('ya_activo', 'El segundo paso ya está activado.');
    const secret = decryptSecret(user.totpSecret, user.id);
    const actual = totpStep(now);
    const limpio = code.replace(/\s/g, '');
    const step = secret && /^\d{6}$/.test(limpio) && [actual, actual - 1, actual + 1].find((s) => timingSafeEqual(Buffer.from(totpCode(secret, s)), Buffer.from(limpio)));
    if (!step) return fail('codigo', CODIGO_INCORRECTO);
    const recoveryCodes = newRecoveryCodes();
    await tx.update(adminUsers).set({ totpEnabledAt: now, totpLastStep: step, recoveryCodes: recoveryCodes.map(huellaRecuperacion) }).where(eq(adminUsers.id, user.id));
    await audit({ actor, action: 'usuario.activar_segundo_factor', entity: 'admin_user', entityId: user.id }, tx);
    return ok({ recoveryCodes });
  });
}

/** Vuelve a pedir contraseña y código antes de algo delicado: exportar, borrar datos de una persona, dar acceso. */
export async function confirmIdentity(actor: Actor, input: { password: string; code: string }): Promise<Result> {
  const [user] = await getDb().select().from(adminUsers).where(eq(adminUsers.id, actor.userId));
  if (!user?.passwordHash || !user.totpEnabledAt) return fail('no_activo', 'El segundo paso no está activado.');
  // El mismo contador que el cambio de contraseña: con una sesión robada no se puede adivinar la contraseña por acá.
  if (!(await hit(`contrasena:${user.id}`, 8, 900)).allowed) return fail('demasiados_intentos', 'Demasiados intentos. Esperá unos minutos y volvé a probar.');
  if (!(await verifyPassword(input.password, user.passwordHash))) return fail('validacion', 'Revisá los datos marcados.', { password: 'La contraseña no coincide.' });
  const codigo = await verifySecondFactor(user.id, input.code);
  return codigo.ok ? ok(undefined) : codigo.code === 'codigo' ? fail('validacion', 'Revisá los datos marcados.', { code: codigo.message }) : codigo;
}

/** Apaga el segundo factor. Pide la contraseña y un código (de la aplicación o de recuperación). */
export async function disableSecondFactor(actor: Actor, input: { password: string; code: string }): Promise<Result> {
  const permitido = await confirmIdentity(actor, input);
  if (!permitido.ok) return permitido;
  await getDb().update(adminUsers).set(SIN_SEGUNDO_FACTOR).where(eq(adminUsers.id, actor.userId));
  await audit({ actor, action: 'usuario.apagar_segundo_factor', entity: 'admin_user', entityId: actor.userId, detail: { por: 'panel' } });
  return ok(undefined);
}

/** Reemplaza los códigos de recuperación (los anteriores dejan de servir). Pide contraseña y código. */
export async function regenerateRecoveryCodes(actor: Actor, input: { password: string; code: string }): Promise<Result<{ recoveryCodes: string[] }>> {
  const permitido = await confirmIdentity(actor, input);
  if (!permitido.ok) return permitido;
  const recoveryCodes = newRecoveryCodes();
  await getDb().update(adminUsers).set({ recoveryCodes: recoveryCodes.map(huellaRecuperacion) }).where(eq(adminUsers.id, actor.userId));
  await audit({ actor, action: 'usuario.regenerar_codigos', entity: 'admin_user', entityId: actor.userId });
  return ok({ recoveryCodes });
}

/** Para la pantalla de seguridad: si está activado y cuántos códigos de recuperación quedan. */
export async function getSecondFactorStatus(userId: string): Promise<{ enabled: boolean; enabledAt: Date | null; recoveryLeft: number }> {
  const [user] = await getDb().select({ at: adminUsers.totpEnabledAt, codes: adminUsers.recoveryCodes }).from(adminUsers).where(eq(adminUsers.id, userId));
  return { enabled: !!user?.at, enabledAt: user?.at ?? null, recoveryLeft: user?.at ? user.codes.length : 0 };
}
