// La cola de fotos. Suben de a una y en partes; mientras una sube, el servidor prepara la anterior. Un corte
// de conexión la pausa y sigue sola cuando vuelve, sin repetir lo que ya llegó. Vive fuera de las pantallas:
// Jenny puede cambiar de una a otra mientras sube.
import type { Result } from '@/domain/resultado';
import { achicar } from './achicar';
import { crearAlmacen } from './almacen';
import { accion, esPasajero, esperarRed, leerRespuesta, SIN_CONEXION } from './cliente';
import { borrar, guardar, leerTodas, vaciar } from './guardadas';

const PARTE = 3 * 1024 * 1024;
const MAXIMO = 15 * 1024 * 1024;
/** Con estos tipos, el iPhone convierte solo las fotos HEIC de la Fototeca. */
export const TIPOS_DE_FOTO = 'image/jpeg,image/png,image/webp';
/** Las que no son de ningún trabajo todavía. */
export const SUELTAS = 'fotos';

export type Etapa = 'espera' | 'subiendo' | 'preparando' | 'lista' | 'fallo';
export interface FotoEnCola {
  clave: string;
  /** El trabajo al que va, o SUELTAS. */
  destino: string;
  nombre: string;
  /** Miniatura local, mientras no hay otra. */
  vista: string | null;
  etapa: Etapa;
  /** Cuánto subió, de 0 a 1. */
  avance: number;
  /** Su identificador en el panel, apenas llega. */
  foto: string | null;
  /** El trabajo ya la tiene entre sus fotos. */
  puesta: boolean;
  aviso: string | null;
  falla: string | null;
  /** Falló, pero la foto sigue en el celular: se puede volver a intentar. */
  reintentable: boolean;
}
export interface Cola { fotos: FotoEnCola[]; /** Se cortó y está esperando para seguir. */ cortada: boolean }
export const cola = crearAlmacen<Cola>({ fotos: [], cortada: false });

const archivos = new Map<string, Blob>();
const cambiar = (clave: string, cambio: Partial<FotoEnCola>) => cola.poner((c) => ({ ...c, fotos: c.fotos.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)) }));
const buscar = (clave: string) => cola.leer().fotos.find((f) => f.clave === clave);
const cortada = (si: boolean) => cola.poner((c) => (c.cortada === si ? c : { ...c, cortada: si }));

/** Lo que muestra la pantalla: «3 de 6». */
export function resumen(fotos: readonly FotoEnCola[]) {
  const validas = fotos.filter((f) => f.etapa !== 'fallo');
  const listas = validas.filter((f) => f.etapa === 'lista').length;
  const subidas = validas.filter((f) => f.etapa === 'lista' || f.etapa === 'preparando').length;
  const avance = validas.reduce((n, f) => n + (f.etapa === 'lista' ? 1 : f.etapa === 'preparando' ? 0.85 : f.avance * 0.8), 0);
  return { total: validas.length, subidas, listas, avance: validas.length ? avance / validas.length : 0, enCurso: listas < validas.length };
}

// ───────────────────────── agregar y sacar ─────────────────────────

export function agregar(destino: string, elegidas: Iterable<File>): string[] {
  tomarCandado();
  const nuevas = [...elegidas].map((archivo, i): FotoEnCola => {
    const clave = crypto.randomUUID();
    archivos.set(clave, archivo);
    void guardar({ clave, destino, nombre: archivo.name, orden: Date.now() + i, archivo, foto: null, puesta: destino === SUELTAS });
    return { clave, destino, nombre: archivo.name, vista: URL.createObjectURL(archivo), etapa: 'espera', avance: 0, foto: null, puesta: destino === SUELTAS, aviso: null, falla: null, reintentable: false };
  });
  cola.poner((c) => ({ ...c, fotos: [...c.fotos, ...nuevas] }));
  void trabajar();
  return nuevas.map((f) => f.clave);
}

/** Una que ya está en el panel y quedó sin preparar: se cerró todo en ese momento. */
export function terminarDePreparar(destino: string, foto: string) {
  if (cola.leer().fotos.some((f) => f.foto === foto)) return;
  cola.poner((c) => ({ ...c, fotos: [...c.fotos, { clave: crypto.randomUUID(), destino, nombre: '', vista: null, etapa: 'preparando', avance: 1, foto, puesta: true, aviso: null, falla: null, reintentable: false }] }));
  void trabajar();
}

export function quitar(clave: string) {
  const f = buscar(clave);
  if (f?.vista) URL.revokeObjectURL(f.vista);
  archivos.delete(clave);
  void borrar(clave);
  cola.poner((c) => ({ ...c, fotos: c.fotos.filter((x) => x.clave !== clave) }));
}
/** Las que ya están en su lugar, con su miniatura del servidor, dejan de ocupar la cola. */
export function olvidarListas(destino: string) {
  for (const f of cola.leer().fotos) if (f.destino === destino && f.etapa === 'lista' && f.puesta) quitar(f.clave);
}

/** El trabajo ya sumó la foto a su lista. */
export function marcarPuesta(clave: string) {
  cambiar(clave, { puesta: true });
  const f = buscar(clave);
  if (!f) return;
  if (f.etapa === 'lista') void borrar(clave); else void guardar({ clave, destino: f.destino, nombre: f.nombre, orden: 0, archivo: null, foto: f.foto, puesta: true });
}
/** Al salir del panel no queda ninguna foto guardada en el celular. */
export async function vaciarCola() { cola.poner({ fotos: [], cortada: false }); archivos.clear(); await vaciar(); }

// ───────────────────────── esperar y seguir ─────────────────────────

let seguirAhora: (() => void) | null = null;
export const reintentar = () => seguirAhora?.();
async function esperar(intento: number): Promise<void> {
  cortada(true);
  await esperarRed(intento, (seguir) => { seguirAhora = seguir; });
  seguirAhora = null;
}
/** Un corte se espera lo que haga falta. Un error del servidor que se repite, no: esa foto queda para después. */
const ERRORES_DEL_SERVIDOR = 4;
async function insistir<T>(pedido: () => Promise<Result<T>>, vale: () => boolean): Promise<Result<T>> {
  let errores = 0;
  for (let intento = 0; ; intento++) {
    const r = await pedido();
    if (r.ok) cortada(false);
    // Con la sesión cerrada no se pierde nada: queda en el celular y sigue al volver a entrar.
    if (r.ok || !vale() || !(esPasajero(r) || r.code === 'sin_sesion')) return r;
    if (r.code === 'servidor' && ++errores >= ERRORES_DEL_SERVIDOR) { cortada(false); return r; }
    await esperar(intento);
  }
}

function mandarParte(clave: string, n: number, datos: Blob, alAvanzar: (bytes: number) => void): Promise<Result<undefined>> {
  return new Promise((listo) => {
    const x = new XMLHttpRequest();
    x.open('PUT', `/api/panel/fotos/parte/?foto=${clave}&n=${n}`);
    x.timeout = 120_000;
    x.upload.onprogress = (e) => alAvanzar(e.loaded);
    x.onload = () => { let cuerpo: unknown = null; try { cuerpo = JSON.parse(x.responseText); } catch { /* no respondió nuestro servidor */ } listo(leerRespuesta<undefined>(cuerpo)); };
    x.onerror = x.ontimeout = x.onabort = () => listo(SIN_CONEXION);
    x.send(datos);
  });
}

// ───────────────────────── subir ─────────────────────────

function fallo(clave: string, falla: string, codigo?: string) {
  const reintentable = codigo === 'servidor';
  cambiar(clave, { etapa: 'fallo', falla, reintentable });
  if (!reintentable) { archivos.delete(clave); void borrar(clave); }
}
export function volverAIntentar(clave: string) {
  cambiar(clave, { etapa: buscar(clave)?.foto ? 'preparando' : 'espera', falla: null, reintentable: false });
  void trabajar();
}

async function subir(clave: string): Promise<void> {
  const sigue = () => buscar(clave) !== undefined;
  let archivo: Blob | null | undefined = archivos.get(clave);
  if (!archivo) return fallo(clave, 'Esa foto ya no está en el celular. Elegila de nuevo.');
  cambiar(clave, { etapa: 'subiendo', avance: 0 });
  if (archivo.size > MAXIMO) archivo = await achicar(archivo, MAXIMO);
  if (!archivo) return fallo(clave, 'Es muy pesada y no se pudo achicar en este celular. Probá con otra versión de la foto.');
  const { size } = archivo;
  const partes = Math.max(1, Math.ceil(size / PARTE));
  // Si al juntarlas falta una, se mandan todas otra vez: una sola vuelta más.
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    for (let n = 0; n < partes; n++) {
      const trozo = archivo.slice(n * PARTE, (n + 1) * PARTE);
      const r = await insistir(() => mandarParte(clave, n, trozo, (b) => cambiar(clave, { avance: Math.min(1, (n * PARTE + b) / size) })), sigue);
      if (!sigue()) return;
      if (!r.ok) return fallo(clave, r.message, r.code);
    }
    const r = await insistir(() => accion('foto.terminar', { upload: clave, parts: partes }, { espera: 90_000 }), sigue);
    if (!sigue()) return;
    if (r.ok) {
      const f = buscar(clave)!;
      archivos.delete(clave);
      cambiar(clave, { etapa: 'preparando', avance: 1, foto: r.data.id, aviso: r.data.notice });
      await guardar({ clave, destino: f.destino, nombre: f.nombre, orden: 0, archivo: null, foto: r.data.id, puesta: f.puesta });
      return;
    }
    if (r.code !== 'incompleta') return fallo(clave, r.message, r.code);
  }
  fallo(clave, 'Se cortó la subida varias veces. Elegila de nuevo.');
}

async function preparar(clave: string): Promise<void> {
  const sigue = () => buscar(clave) !== undefined;
  const id = buscar(clave)?.foto;
  if (!id) return;
  // Una foto que ya estaba cargada suele tener todo hecho.
  const ya = await insistir(() => accion('foto.ver', { ids: [id] }), sigue);
  if (!sigue()) return;
  if (ya.ok && ya.data[0]?.retired) return fallo(clave, 'Esa foto ya estaba en el panel y la retiraste. Si querés usarla, recuperala primero en Fotos.');
  if (!ya.ok || ya.data[0]?.blockers.includes('archivo')) {
    const r = await insistir(() => accion('foto.preparar', { id, view: {} }, { espera: 90_000 }), sigue);
    if (!sigue()) return;
    if (!r.ok) return fallo(clave, r.message, r.code);
  }
  cambiar(clave, { etapa: 'lista' });
  if (buscar(clave)?.puesta) await borrar(clave);
}

// Dos tareas a la vez, cada una de a una foto: el celular sube y el servidor prepara.
const tareas: { espera: Promise<void> | null; preparando: Promise<void> | null } = { espera: null, preparando: null };
const vaciarEtapa = (etapa: 'espera' | 'preparando', hacer: (clave: string) => Promise<void>): Promise<void> => (tareas[etapa] ??= (async () => {
  // Un instante, para que la tarea quede anotada antes de empezar. Al terminar se borra junto con la última
  // mirada a la cola: una foto que llega justo entonces abre una tarea nueva.
  await null;
  for (let f; (f = cola.leer().fotos.find((x) => x.etapa === etapa)); ) {
    const { clave } = f;
    await hacer(clave).catch(() => fallo(clave, 'Algo falló con esta foto. Probá de nuevo.', 'servidor'));
    if (etapa === 'espera') void vaciarEtapa('preparando', preparar);
  }
  tareas[etapa] = null;
})());

async function trabajar() {
  // Si el iPhone se bloquea, la subida se frena: mientras haya fotos en camino, la pantalla queda prendida.
  const luces: WakeLockSentinel[] = [];
  const prender = () => { if ('wakeLock' in navigator && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { luces.push(l); }, () => {}); };
  prender();
  document.addEventListener('visibilitychange', prender);
  await vaciarEtapa('espera', subir);
  await vaciarEtapa('preparando', preparar);
  document.removeEventListener('visibilitychange', prender);
  for (const l of luces) void l.release().catch(() => {});
}

// ───────────────────────── retomar ─────────────────────────

// Una sola pestaña se ocupa de lo que quedó guardado: si hay otra subiendo, esta no la repite.
let candado: Promise<boolean> | undefined;
function tomarCandado(): Promise<boolean> {
  return (candado ??= new Promise((listo) => {
    if (!('locks' in navigator)) { listo(true); return; }
    navigator.locks.request('panel-fotos', { ifAvailable: true }, (c) => { listo(c !== null); return c ? new Promise(() => {}) : undefined; }).catch(() => listo(true));
  }));
}
export async function retomar() {
  if (!(await tomarCandado())) { candado = undefined; return; }
  const enMemoria = new Set(cola.leer().fotos.map((f) => f.clave));
  const pendientes = (await leerTodas()).filter((g) => !enMemoria.has(g.clave));
  if (pendientes.length === 0) return;
  for (const g of pendientes) if (g.archivo) archivos.set(g.clave, g.archivo);
  cola.poner((c) => ({ ...c, fotos: [...c.fotos, ...pendientes.map((g): FotoEnCola => ({
    clave: g.clave, destino: g.destino, nombre: g.nombre, vista: g.archivo ? URL.createObjectURL(g.archivo) : null, etapa: g.foto ? 'preparando' : 'espera',
    avance: g.foto ? 1 : 0, foto: g.foto, puesta: g.puesta, aviso: null, falla: null, reintentable: false,
  }))] }));
  void trabajar();
}
