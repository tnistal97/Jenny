// Cómo le habla el panel al servidor. Toda respuesta termina en un Result con un mensaje que Jenny entiende:
// también cuando se corta la conexión, se cierra la sesión o responde algo que no es nuestro servidor.
import type { Failure, Result } from '@/domain/resultado';
import type { DatosDe, NombreDeAccion, RespuestaDe } from '@/server/panel/acciones';
import { crearAlmacen } from './almacen';

export const SIN_CONEXION: Failure = { ok: false, code: 'sin_conexion', message: 'No hay conexión. Lo que escribiste sigue acá: probá de nuevo en un momento.' };
const SIN_RESPUESTA: Failure = { ok: false, code: 'servidor', message: 'El servidor no respondió. Probá de nuevo en un momento.' };

/** Verdadero cuando el servidor dijo que ya no hay sesión: el panel muestra cómo volver a entrar. */
export const sesionCerrada = crearAlmacen(false);

/** Errores que se arreglan solos si se vuelve a intentar. */
export const esPasajero = (r: Result<unknown>) => !r.ok && (r.code === 'sin_conexion' || r.code === 'servidor');

/**
 * Espera antes de volver a intentar, cada vez un poco más. Si vuelve la red, sigue en el momento; si el teléfono
 * ya sabe que no hay, no prueba cada segundo: eso solo gasta batería. `apurar` recibe cómo seguir ya mismo.
 */
export function esperarRed(intento: number, apurar?: (seguir: () => void) => void): Promise<void> {
  return new Promise((listo) => {
    const seguir = () => { clearTimeout(reloj); removeEventListener('online', seguir); listo(); };
    const reloj = setTimeout(seguir, navigator.onLine ? Math.min(30_000, 1_500 * 2 ** intento) : 30_000);
    addEventListener('online', seguir);
    apurar?.(seguir);
  });
}

/** Repite un pedido mientras el problema sea la conexión. Solo para lo que se puede mandar dos veces sin consecuencias. */
export async function insistir<T>(pedido: () => Promise<Result<T>>): Promise<Result<T>> {
  for (let intento = 0; ; intento++) {
    const r = await pedido();
    if (!esPasajero(r)) return r;
    await esperarRed(intento);
  }
}

export function leerRespuesta<T>(cuerpo: unknown): Result<T> {
  if (!cuerpo || typeof cuerpo !== 'object' || !('ok' in cuerpo)) return SIN_RESPUESTA;
  if (cuerpo.ok === true) return cuerpo as Result<T>;
  // Los controles de acceso responden { error: { code, message } }; las acciones, { code, message, fields }.
  const f = ('error' in cuerpo ? cuerpo.error : cuerpo) as Partial<Failure> | null;
  if (!f || typeof f.code !== 'string' || typeof f.message !== 'string') return SIN_RESPUESTA;
  if (f.code === 'sin_sesion') sesionCerrada.poner(true);
  return { ok: false, code: f.code, message: f.message, ...(f.fields ? { fields: f.fields } : {}) };
}

interface Opciones { /** Milisegundos antes de darlo por perdido. */ espera?: number; /** Que el pedido termine aunque se cierre la pantalla. */ alCerrar?: boolean }

export async function enviar<T>(url: string, datos: unknown, { espera = 30_000, alCerrar = false }: Opciones = {}): Promise<Result<T>> {
  try {
    const r = await fetch(url, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos), cache: 'no-store',
      ...(alCerrar ? { keepalive: true } : { signal: AbortSignal.timeout(espera) }),
    });
    return leerRespuesta<T>(await r.json().catch(() => null));
  } catch {
    return SIN_CONEXION;
  }
}

/** Una acción del panel (src/server/panel/acciones.ts), con sus datos y su respuesta tipados. */
export const accion = <K extends NombreDeAccion>(nombre: K, datos: DatosDe<K>, opciones?: Opciones): Promise<RespuestaDe<K>> =>
  enviar('/api/panel/accion/', { accion: nombre, datos }, opciones) as Promise<RespuestaDe<K>>;

type Pasos = {
  contrasena: [{ email: string; password: string }, { name: string; secondFactor: boolean }];
  codigo: [{ code: string }, { name: string; recoveryLeft: number; usedRecoveryCode: boolean }];
  'invitacion.ver': [{ token: string }, { name: string; email: string }];
  'invitacion.usar': [{ token: string; password: string }, { name: string; secondFactor: boolean }];
  salir: [object, undefined];
};
/** Lo único que funciona sin sesión: entrar, usar una invitación y salir. */
export const ingresar = <P extends keyof Pasos>(paso: P, datos: Pasos[P][0]) => enviar<Pasos[P][1]>('/api/panel/ingresar/', { paso, ...datos });

/**
 * Cambia de página con una carga completa. Se usa al entrar y al salir: la sesión es otra y nada de lo que
 * quedó en memoria sirve; además, así el iPhone ofrece guardar la contraseña.
 */
export const cargar = (ruta: string) => window.location.assign(ruta);

const VOLVER = 'panel:volver';
/** Se cerró la sesión en medio de algo: después de entrar, vuelve a la misma pantalla. */
export function salirAIngresar() {
  try { sessionStorage.setItem(VOLVER, location.pathname); } catch { /* sin permiso para guardar: vuelve a Inicio */ }
  cargar('/panel/ingresar/');
}
export function entrarAlPanel() {
  let ruta: string | null = null;
  try { ruta = sessionStorage.getItem(VOLVER); sessionStorage.removeItem(VOLVER); } catch { /* idem */ }
  cargar(ruta && /^\/panel\/(?!ingresar|invitacion)[\w/-]*$/.test(ruta) ? ruta : '/panel/');
}
