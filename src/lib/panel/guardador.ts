// Guarda solo, dos segundos después de escribir. Es la misma pieza para un trabajo, un texto, un ajuste o las
// notas de una consulta. Nunca hay dos guardados a la vez, si se corta la conexión reintenta, y si la pantalla
// se cierra manda lo que falte.
import type { Failure, Result } from '@/domain/resultado';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { esPasajero } from './cliente';

export type EstadoGuardado = 'al_dia' | 'pendiente' | 'guardando' | 'guardado' | 'sin_conexion' | 'mal' | 'conflicto';
export interface Guardado<T> {
  valor: T;
  estado: EstadoGuardado;
  falla: Failure | null;
  /** Algo escrito en este celular que no llegó a guardarse (se cerró el panel sin conexión). */
  recuperable: { valor: T; hora: string } | null;
}
export interface Opciones<T, R> {
  inicial: T;
  guardar(valor: T, alCerrar: boolean): Promise<Result<R>>;
  alGuardar?(respuesta: R): void;
  /** Motivo por el que todavía no conviene mandarlo: falta un dato que el servidor va a exigir. */
  frenar?(valor: T): Failure | null;
  /** Nombre del respaldo en este celular. Sin nombre no se respalda: así van los datos de clientas. */
  respaldo?: string;
}

const ESPERA = 2_000;
const PREFIJO = 'panel:sin-guardar:';
/** Al salir, no queda nada escrito en el celular. */
export function borrarRespaldos() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIJO)) localStorage.removeItem(k); } catch { /* sin permiso para guardar: no hay nada que borrar */ }
}

/** Para comparar: el servidor recorta los espacios de las puntas, y eso no es un cambio de otra persona. */
const parejo = (x: unknown) => JSON.stringify(x, (_, v: unknown) => (typeof v === 'string' ? v.trim() : v));

const abiertos = new Set<{ guardarYa(): Promise<boolean> }>();
/** Todo lo que haya a medio guardar en la pantalla: un trabajo y sus permisos, por ejemplo. */
export const guardarTodo = async () => { await Promise.all([...abiertos].map((g) => g.guardarYa())); };

export class Guardador<T, R = unknown> {
  #foto: Guardado<T>;
  #oyentes = new Set<() => void>();
  #reloj: ReturnType<typeof setTimeout> | undefined;
  #enCurso: Promise<boolean> | null = null;
  /** Cuenta los cambios: si al volver la respuesta el número es otro, siguió escribiendo. */
  #cambios = 0;
  #guardados = 0;
  #intentos = 0;
  /** Lo último que mandó la página, para reconocer cuándo trae algo nuevo de verdad. */
  #visto: string;
  constructor(private o: Opciones<T, R>) {
    this.#foto = { valor: o.inicial, estado: 'al_dia', falla: null, recuperable: null };
    this.#visto = parejo(o.inicial);
  }
  /**
   * La página se volvió a dibujar. Si trae un valor distinto del que había mandado antes, y acá no hay nada sin
   * guardar, se toma. Si repite el de antes, no: puede ser una respuesta que salió antes del último guardado.
   */
  configurar(o: Opciones<T, R>) {
    this.o = o;
    const llega = parejo(o.inicial);
    if (llega === this.#visto) return;
    this.#visto = llega;
    if (!this.sinGuardar && parejo(this.#foto.valor) !== llega) this.adoptar(o.inicial);
  }

  leer = () => this.#foto;
  suscribir = (avisar: () => void) => { this.#oyentes.add(avisar); return () => { this.#oyentes.delete(avisar); }; };
  #poner(cambio: Partial<Guardado<T>>) { this.#foto = { ...this.#foto, ...cambio }; for (const avisar of this.#oyentes) avisar(); }
  get sinGuardar() { return this.#cambios !== this.#guardados; }

  cambiar = (cambio: Partial<T> | ((antes: T) => T)) => {
    const valor = typeof cambio === 'function' ? cambio(this.#foto.valor) : { ...this.#foto.valor, ...cambio };
    this.#cambios += 1;
    this.#intentos = 0;
    this.#poner({ valor, estado: this.#enCurso ? this.#foto.estado : 'pendiente', falla: null });
    this.#respaldar();
    this.#programar(ESPERA);
  };
  /** Llegó una versión más nueva del servidor y acá no había nada sin guardar. */
  adoptar(valor: T) { this.#guardados = this.#cambios; clearTimeout(this.#reloj); this.#poner({ valor, estado: 'al_dia', falla: null }); }

  #programar(ms: number) { clearTimeout(this.#reloj); this.#reloj = setTimeout(() => { void this.#tanda(); }, ms); }
  async #tanda(alCerrar = false): Promise<boolean> {
    clearTimeout(this.#reloj);
    while (this.#enCurso) await this.#enCurso;
    if (!this.sinGuardar) return true;
    this.#enCurso = this.#mandar(alCerrar).finally(() => { this.#enCurso = null; });
    return this.#enCurso;
  }
  /** Sin esperar los dos segundos. Verdadero si quedó todo guardado, también lo que se escribió en el medio. */
  guardarYa = async (alCerrar = false): Promise<boolean> => {
    while (this.sinGuardar) if (!(await this.#tanda(alCerrar))) return false;
    return true;
  };
  async #mandar(alCerrar: boolean): Promise<boolean> {
    const { valor } = this.#foto;
    const numero = this.#cambios;
    const freno = this.o.frenar?.(valor);
    if (freno) { this.#poner({ estado: 'mal', falla: freno }); return false; }
    this.#poner({ estado: 'guardando' });
    const r = await this.o.guardar(valor, alCerrar);
    const siguio = this.#cambios !== numero;
    if (r.ok) {
      this.#guardados = numero;
      this.#intentos = 0;
      this.o.alGuardar?.(r.data);
      this.#poner({ estado: siguio ? 'pendiente' : 'guardado', falla: null });
      if (siguio) this.#programar(ESPERA); else this.#respaldar();
      return true;
    }
    if (esPasajero(r)) {
      this.#poner({ estado: 'sin_conexion', falla: r });
      this.#programar(Math.min(30_000, 2_000 * 2 ** this.#intentos));
      this.#intentos += 1;
    } else {
      this.#poner({ estado: r.code === 'conflicto' ? 'conflicto' : 'mal', falla: r });
      if (siguio && r.code !== 'conflicto') this.#programar(ESPERA);
    }
    return false;
  }

  // ── respaldo en el celular ──
  get #nombre() { return this.o.respaldo && PREFIJO + this.o.respaldo; }
  #respaldar() {
    if (!this.#nombre) return;
    try {
      if (this.sinGuardar) localStorage.setItem(this.#nombre, JSON.stringify({ valor: this.#foto.valor, hora: new Date().toISOString() }));
      else localStorage.removeItem(this.#nombre);
    } catch { /* sin lugar o en modo privado: se pierde el respaldo, no lo escrito */ }
  }
  recuperar = () => { const r = this.#foto.recuperable; if (r) { this.#poner({ recuperable: null }); this.cambiar(() => r.valor); } };
  olvidar = () => { this.#poner({ recuperable: null }); this.#respaldar(); };

  montar = () => {
    if (this.#nombre && !this.sinGuardar) {
      try {
        const r = JSON.parse(localStorage.getItem(this.#nombre) ?? 'null') as Guardado<T>['recuperable'];
        if (r && JSON.stringify(r.valor) !== JSON.stringify(this.#foto.valor)) this.#poner({ recuperable: r });
      } catch { /* un respaldo ilegible no sirve */ }
    }
    const volvio = () => { if (this.sinGuardar) { this.#intentos = 0; void this.guardarYa(); } };
    const seVa = () => { if (document.visibilityState === 'hidden' && this.sinGuardar) void this.guardarYa(true); };
    abiertos.add(this);
    addEventListener('online', volvio);
    addEventListener('pagehide', seVa);
    document.addEventListener('visibilitychange', seVa);
    return () => {
      abiertos.delete(this);
      removeEventListener('online', volvio);
      removeEventListener('pagehide', seVa);
      document.removeEventListener('visibilitychange', seVa);
      if (this.sinGuardar) void this.guardarYa();
    };
  };
}

/** Une un guardador a la pantalla. */
export function useVivo<T, R>(g: Guardador<T, R>): Guardado<T> {
  const foto = useSyncExternalStore(g.suscribir, g.leer, g.leer);
  useEffect(() => g.montar(), [g]);
  return foto;
}

// Al salir de una pantalla y volver, el navegador muestra la copia que tenía, que puede ser anterior al último
// guardado. Por eso cada cosa abierta conserva su guardador mientras dure el panel: manda lo que escribió ella.
const abiertas = new Map<string, unknown>();
/** El que ya existe con ese nombre, o uno nuevo. En el servidor, siempre nuevo: ahí la memoria es de todos. */
export function conservar<X>(clave: string, crear: () => X): X {
  if (typeof window === 'undefined') return crear();
  if (!abiertas.has(clave)) abiertas.set(clave, crear());
  return abiertas.get(clave) as X;
}
export function useGuardador<T, R>(clave: string, opciones: Opciones<T, R>) {
  const [g] = useState(() => conservar(`guardador:${clave}`, () => new Guardador<T, R>(opciones)));
  useEffect(() => { g.configurar(opciones); });
  return [useVivo(g), g] as const;
}
