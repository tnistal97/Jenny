'use client';
// Une las fotos que suben con las que ya están en el trabajo: apenas llega una, entra al final de la lista.
import { useCallback, useEffect, useState } from 'react';
import type { Project } from '@/domain/contenido';
import { crearAlmacen, useAlmacen } from '@/lib/panel/almacen';
import { accion, insistir } from '@/lib/panel/cliente';
import type { EnEdicion } from '@/lib/panel/documento';
import type { Foto } from '@/lib/panel/fotos';
import { cola, marcarPuesta, quitar, terminarDePreparar } from '@/lib/panel/subidas';

export function useFotosDelTrabajo(e: EnEdicion<'proyecto'>, iniciales: Foto[]) {
  const { doc } = e;
  const [fichas] = useState(() => crearAlmacen(new Map(iniciales.map((f) => [f.id, f]))));
  const porId = useAlmacen(fichas);
  const enCola = useAlmacen(cola);

  // Insiste hasta tenerlas: sin su ficha, una foto que ya subió se quedaría en «preparándose».
  const actualizar = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const r = await insistir(() => accion('foto.ver', { ids }));
    if (r.ok) fichas.poner((m) => new Map([...m, ...r.data.map((f) => [f.id, f] as const)]));
  }, [fichas]);

  // La página trae las fichas al abrirse; si se vuelve a pedir, valen las nuevas.
  useEffect(() => { fichas.poner((m) => new Map([...m, ...iniciales.map((f) => [f.id, f] as const)])); }, [fichas, iniciales]);

  useEffect(() => {
    const vistas = new Set<string>();
    const recoger = () => {
      for (const f of cola.leer().fotos) {
        if (f.destino !== doc.id || !f.foto) continue;
        const id = f.foto;
        if (!f.puesta) {
          doc.guardador.cambiar((p: Project) => (p.photos.some((x) => x.photoId === id) ? p : { ...p, photos: [...p.photos, { photoId: id, view: 'completa', caption: '' }] }));
          marcarPuesta(f.clave);
          void doc.guardador.guardarYa();
        }
        // Cuando está preparada, la miniatura del servidor reemplaza a la del celular.
        if (f.etapa === 'lista' && !vistas.has(f.clave)) { vistas.add(f.clave); void actualizar([id]).then(() => quitar(f.clave)); }
      }
    };
    // Se avisa después: recoger cambia la misma cola que está avisando.
    const despues = () => queueMicrotask(recoger);
    despues();
    return cola.suscribir(despues);
  }, [doc, actualizar]);

  // Toda foto del trabajo tiene que tener su ficha: la que acaba de llegar y la que se sumó desde otro lado.
  const sinFicha = e.borrador.photos.filter((p) => !porId.has(p.photoId)).map((p) => p.photoId).join(' ');
  useEffect(() => { if (sinFicha) void actualizar(sinFicha.split(' ')); }, [sinFicha, actualizar]);

  // Quedó alguna a medio preparar (se cerró el panel en ese momento): se termina sola, en la misma cola.
  useEffect(() => {
    for (const f of iniciales) if (f.blockers.includes('archivo') && !f.retired) terminarDePreparar(doc.id, f.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez, al abrir
  }, []);

  const deEste = enCola.fotos.filter((f) => f.destino === doc.id);
  const fotos = e.borrador.photos.flatMap((p) => porId.get(p.photoId) ?? []);
  /** Subiendo, preparándose o sin ficha todavía. */
  const enCamino = deEste.filter((f) => f.etapa !== 'lista' && f.etapa !== 'fallo' && !f.puesta).length + e.borrador.photos.filter((p) => !porId.has(p.photoId) || deEste.some((f) => f.foto === p.photoId && f.etapa === 'preparando')).length;
  return { fotos, porId, enCola: deEste, enCamino, cortada: enCola.cortada, actualizar };
}
export type FotosDelTrabajo = ReturnType<typeof useFotosDelTrabajo>;
