'use client';
// Un trabajo, un texto o un servicio abierto para editar: se guarda solo como borrador y se publica cuando ella
// quiere. Lo que ve la gente no cambia hasta ese momento.
import { useEffect, useState } from 'react';
import type { ContentOf } from '@/domain/contenido';
import { fail, type Result } from '@/domain/resultado';
import { crearAlmacen, useAlmacen } from './almacen';
import { accion, SIN_CONEXION } from './cliente';
import { conservar, Guardador, useVivo } from './guardador';
import type { Situacion } from './palabras';
import type { Editable } from './tipos';

export interface Abierto<K extends Editable = Editable> {
  id: string; kind: K; key: string; draft: ContentOf<K>;
  publicado: boolean; pendientes: boolean; archivado: boolean; revision: number;
  /** Lo que falta para publicarlo, dicho por el servidor. */
  faltan: string[];
}
type Info = Omit<Abierto, 'id' | 'kind' | 'draft'>;
type Guardado = { revision: number; pendingChanges: boolean; missing: string[] };

export class Documento<K extends Editable> {
  readonly id: string;
  readonly kind: K;
  readonly info;
  readonly guardador: Guardador<ContentOf<K>, Guardado>;
  /** Decidió quedarse con lo suyo: el próximo guardado no compara con lo que haya cambiado en otro lado. */
  #pisar = false;
  /** Mientras se publica no se guarda: los dos suben el número de versión y parecería que lo cambió otra persona. */
  #publicando: Promise<unknown> = Promise.resolve();

  constructor(d: Abierto<K>) {
    this.id = d.id;
    this.kind = d.kind;
    this.info = crearAlmacen<Info>(leerInfo(d));
    this.guardador = new Guardador<ContentOf<K>, Guardado>({
      inicial: d.draft, respaldo: d.id,
      guardar: async (draft, alCerrar) => {
        if (!alCerrar) await this.#publicando;
        return accion('documento.guardar', { id: d.id, kind: d.kind, draft: draft as Record<string, unknown>, ...(this.#pisar ? {} : { revision: this.info.leer().revision }) }, { alCerrar });
      },
      alGuardar: (r) => { this.#pisar = false; this.info.poner((i) => ({ ...i, revision: r.revision, pendientes: r.pendingChanges, faltan: r.missing })); },
    });
  }

  /** Lo que llega de la página: si es más nuevo y acá no hay nada escrito sin guardar, se toma. */
  recibir(d: Abierto<K>) {
    if (d.revision <= this.info.leer().revision || this.guardador.sinGuardar) return;
    this.info.poner(leerInfo(d));
    this.guardador.adoptar(d.draft);
  }
  quedarseConEsto() { this.#pisar = true; this.guardador.cambiar((v) => ({ ...v })); return this.guardador.guardarYa(); }

  async publicar(): Promise<Result<unknown>> {
    if (!(await this.guardador.guardarYa())) return this.guardador.leer().falla ?? SIN_CONEXION;
    const pedido = accion('documento.publicar', { ids: [this.id] });
    this.#publicando = pedido;
    const r = await pedido;
    if (r.ok) this.info.poner((i) => ({ ...i, publicado: true, pendientes: false, archivado: false, revision: i.revision + 1, faltan: [] }));
    return r;
  }
}
const leerInfo = ({ key, publicado, pendientes, archivado, revision, faltan }: Abierto): Info => ({ key, publicado, pendientes, archivado, revision, faltan });

export function useDocumento<K extends Editable>(abierto: Abierto<K>) {
  const [doc] = useState(() => conservar(`documento:${abierto.id}`, () => new Documento(abierto)));
  const { guardador } = doc;
  const guardado = useVivo(guardador);
  const info = useAlmacen(doc.info);
  useEffect(() => { doc.recibir(abierto); }, [doc, abierto]);
  // Lo recién escrito ya es un cambio sin publicar, aunque todavía no haya llegado al servidor.
  const escribiendo = guardado.estado === 'pendiente' || guardado.estado === 'guardando' || guardado.estado === 'sin_conexion' || guardado.estado === 'mal';
  const pendientes = info.pendientes || escribiendo;
  const estado: Situacion = info.archivado ? 'archivado' : !info.publicado ? 'borrador' : pendientes ? 'con_cambios' : 'publicado';
  return { doc, borrador: guardado.valor, cambiar: guardador.cambiar, guardado, campos: guardado.falla?.fields ?? {}, info, estado };
}
export type EnEdicion<K extends Editable> = ReturnType<typeof useDocumento<K>>;

// ───────────────────────── sacar del sitio, con vuelta atrás ─────────────────────────

interface Sacable { id: string; kind: Editable; publicado: boolean; pendientes: boolean; draft: unknown }
const encadenar = async (pasos: Array<() => Promise<Result<unknown>>>): Promise<Result<undefined>> => {
  for (const paso of pasos) { const r = await paso(); if (!r.ok) return r; }
  return { ok: true, data: undefined };
};
/**
 * Lo oculta o lo archiva. Devuelve cómo deshacerlo: vuelve a publicar la misma versión que se veía y deja el
 * borrador como estaba. Publicar el borrador a secas mostraría cambios que ella todavía no decidió publicar.
 */
export async function sacar(d: Sacable, modo: 'ocultar' | 'archivar'): Promise<Result<{ deshacer: () => Promise<Result<undefined>> }>> {
  let version: number | undefined;
  if (d.publicado) {
    const v = await accion('documento.versiones', { id: d.id });
    if (!v.ok) return v;
    version = v.data.find((x) => x.current)?.id;
    if (d.pendientes && version === undefined) return fail('sin_version', 'No encontramos la versión publicada. Actualizá la página y probá de nuevo.');
  }
  const r = await (modo === 'ocultar' ? accion('documento.ocultar', { id: d.id }) : accion('documento.archivar', { id: d.id, archived: true }));
  if (!r.ok) return r;
  return {
    ok: true,
    data: {
      deshacer: () => encadenar([
        ...(modo === 'archivar' ? [() => accion('documento.archivar', { id: d.id, archived: false })] : []),
        ...(d.publicado && d.pendientes ? [() => accion('documento.restaurar', { id: d.id, version: version! })] : []),
        ...(d.publicado ? [() => accion('documento.publicar', { ids: [d.id] })] : []),
        ...(d.publicado && d.pendientes ? [() => accion('documento.guardar', { id: d.id, kind: d.kind, draft: d.draft as Record<string, unknown> })] : []),
      ]),
    },
  };
}
