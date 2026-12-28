// Entrar, completar el segundo paso, usar una invitación y salir. Es lo único del panel que funciona sin sesión.
import { z } from 'zod';
import { fail, ok, type Result } from '@/domain/resultado';
import { acceptInvitation, login, loginSecondFactor, logout } from '@/server/auth';
import { panelReady } from '@/server/env';
import { hit } from '@/server/limites';
import { hashIp, isSameOrigin, privateJson, readJson } from '@/server/peticion';
import { getInvite } from '@/server/usuarios';

const clave = z.string().regex(/^[\w-]{43}$/);
const schema = z.discriminatedUnion('paso', [
  z.object({ paso: z.literal('contrasena'), email: z.string().max(200), password: z.string().max(300) }),
  z.object({ paso: z.literal('codigo'), code: z.string().max(40) }),
  z.object({ paso: z.literal('invitacion.ver'), token: clave }),
  z.object({ paso: z.literal('invitacion.usar'), token: clave, password: z.string().max(300) }),
  z.object({ paso: z.literal('salir') }),
]);

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return privateJson(fail('origen', 'Pedido no permitido.'), 403);
  if (!panelReady()) return privateJson(fail('apagado', 'El panel todavía no está configurado.'), 503);
  const cuerpo = await readJson(request, 4_000);
  const parsed = schema.safeParse(cuerpo.ok ? cuerpo.data : null);
  if (!parsed.success) return privateJson(fail('validacion', 'Este enlace no sirve. Pedí uno nuevo.'));
  const d = parsed.data;
  try {
    switch (d.paso) {
      case 'contrasena': return privateJson(await login(d, request.headers));
      case 'codigo': return privateJson(await loginSecondFactor(d.code, request.headers));
      case 'invitacion.usar': return privateJson(await acceptInvitation(d.token, d.password));
      case 'invitacion.ver': {
        if (!(await hit(`invitacion:ip:${hashIp(request.headers)}`, 20, 900)).allowed) return privateJson(fail('demasiados_intentos', 'Hubo demasiados intentos. Esperá unos minutos.'));
        const r = await getInvite(d.token);
        return privateJson(r.ok ? (ok({ name: r.data.name, email: r.data.email }) satisfies Result<unknown>) : r);
      }
      case 'salir': await logout(); return privateJson(ok(undefined));
    }
  } catch (error) {
    console.error('[ingreso]', (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).name);
    return privateJson(fail('servidor', 'No pudimos comprobar tus datos. Probá de nuevo en un momento.'), 500);
  }
}
