'use client';
// Una lista de contenido: se busca, se abre, se ordena y se recupera lo archivado. Es la misma para trabajos,
// servicios, preguntas, categorías, testimonios e Instagram.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { avisar, avisarConDeshacer } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { estrenar } from '@/lib/panel/estrenar';
import { enGenero, type Situacion } from '@/lib/panel/palabras';
import { type Editable, TIPOS } from '@/lib/panel/tipos';
import { Agarre, useOrden } from '../orden';
import { Boton } from '../piezas';

export interface EnLista {
  id: string; ruta: string; nombre: string;
  estado: Situacion;
  detalle?: string | null;
  /** Está publicado, pero igual no se ve. */
  problema?: string | null;
  mini?: { src: string | null; foco: string } | null;
  destacado?: boolean;
  /** Solo donde se puede destacar desde la lista: lo que hay guardado, y de qué momento es. */
  guardado?: { draft: Record<string, unknown>; revision: number };
}
const CORTO: Record<Situacion, string> = { borrador: 'Borrador', publicado: 'Publicado', con_cambios: 'Publicado, con cambios sin publicar', archivado: 'Archivado' };
const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function Lista({ kind, items, vacia, conDestacar, nuevo }: { kind: Editable; items: EnLista[]; vacia: ReactNode; conDestacar?: boolean; /** El botón para sumar otro. */ nuevo?: ReactNode }) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [ordenando, setOrdenando] = useState(false);
  const [dicho, setDicho] = useState('');
  // Lo que ella acaba de mover vale hasta que la lista que llega dice lo mismo. Con varios toques seguidos, una respuesta
  // vieja no la hace volver atrás.
  const [local, setLocal] = useState<string[] | null>(null);
  const deAfuera = items.map((x) => x.id).join();
  if (local && local.join() === deAfuera) setLocal(null);
  const enOrden = local ? [...local.flatMap((id) => items.find((x) => x.id === id) ?? []), ...items.filter((x) => !local.includes(x.id))] : items;

  async function guardarOrden(ids: string[], antes: string[], deshaciendo = false) {
    setLocal(ids);
    const r = await accion('documento.ordenar', { kind, ids });
    if (!r.ok) { avisar(r.message); setLocal(null); router.refresh(); return; }
    estrenar();
    if (deshaciendo) avisar('Volvió al orden anterior.'); else avisarConDeshacer('Orden guardado. Ya se ve así en el sitio.', () => void guardarOrden(antes, ids, true));
    router.refresh();
  }
  const { items: visibles, caja, item, agarre, correr, llevar } = useOrden(enOrden, (ids, antes) => {
    const movido = ids.find((id, i) => id !== antes[i] && antes.indexOf(id) !== i);
    if (movido) setDicho(`${items.find((x) => x.id === movido)?.nombre}: lugar ${ids.indexOf(movido) + 1} de ${ids.length}.`);
    void guardarOrden(ids, antes);
  });

  async function destacar(x: EnLista) {
    if (!x.guardado) return;
    const { draft } = x.guardado;
    let { revision } = x.guardado;
    const cambiar = async (featured: boolean) => {
      const r = await accion('documento.guardar', { id: x.id, kind, draft: { ...draft, featured }, revision });
      if (!r.ok) return r;
      revision = r.data.revision;
      // Si lo único nuevo es esto, se publica en el momento. Si tenía otros cambios, los publica ella.
      if (x.estado !== 'publicado') return r;
      const p = await accion('documento.publicar', { ids: [x.id] });
      if (p.ok) revision += 1;
      return p;
    };
    const r = await cambiar(!x.destacado);
    router.refresh();
    if (!r.ok) { avisar(r.code === 'conflicto' ? 'Este trabajo se cambió desde otro lado. Ya lo ves al día: probá de nuevo.' : r.message); return; }
    const que = x.destacado ? 'Ya no está destacado' : 'Destacado';
    avisarConDeshacer(x.estado === 'publicado' ? `${que}.` : `${que}: se ve cuando lo publiques.`, () => void cambiar(!!x.destacado).then((v) => { if (!v.ok) avisar(v.message); router.refresh(); }));
  }

  if (items.length === 0) return <div className="vacio">{vacia}</div>;
  const buscado = plano(texto.trim());
  const filtrados = buscado && !ordenando ? visibles.filter((x) => plano(`${x.nombre} ${x.detalle ?? ''}`).includes(buscado)) : visibles;
  return (
    <>
      {(items.length > 1 || nuevo) && (
        <div className="herramientas">
          {!ordenando && items.length > 6 ? (
            <input className="entrada" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar" aria-label={`Buscar en ${TIPOS[kind].muchos.toLowerCase()}`} enterKeyHint="search" autoCapitalize="none" autoCorrect="off" />
          ) : ordenando ? <span className="chico suave">Arrastrá desde los puntos o usá las flechas.</span> : nuevo ?? <span />}
          {items.length > 1 && <Boton aria-pressed={ordenando} onClick={() => { setOrdenando((v) => !v); setTexto(''); }}>{ordenando ? 'Listo' : 'Ordenar'}</Boton>}
        </div>
      )}
      <ul className={`filas${ordenando ? ' ordenando' : ''}`} ref={caja}>
        {filtrados.map((x, i) => {
          const cuerpo = (
            <>
              {x.mini !== undefined && (x.mini?.src ? <img className="mini" src={x.mini.src} alt="" loading="lazy" style={{ objectPosition: x.mini.foco }} /> : <span className="mini" />)}
              <span className="cuerpo">
                <b>{x.nombre}</b>
                {ordenando ? (
                  <span className="junto">
                    {conDestacar && <button type="button" className="texto-boton destacar" onClick={() => void destacar(x)}>{x.destacado ? 'Dejar de destacar' : 'Destacar'}<span className="oculto"> {x.nombre}</span></button>}
                    {i > 1 && <button type="button" className="texto-boton destacar" onClick={() => llevar(x.id, 0)}>Poner primero<span className="oculto"> {x.nombre}</span></button>}
                  </span>
                ) : (
                  <>
                    <span>{[enGenero(CORTO[x.estado], TIPOS[kind].femenino), x.destacado && 'destacado'].filter(Boolean).join(' · ')}</span>
                    {x.problema ? <span className="falta">{x.problema}</span> : x.detalle && <span>{x.detalle}</span>}
                  </>
                )}
              </span>
            </>
          );
          return (
            <li key={x.id} {...item(x.id)}>
              {ordenando ? (
                <div className="fila">
                  {cuerpo}
                  <span className="mover">
                    <button type="button" className="flecha" disabled={i === 0} aria-label={`Subir ${x.nombre}`} onClick={() => correr(x.id, -1)} />
                    <button type="button" className="flecha abajo" disabled={i === filtrados.length - 1} aria-label={`Bajar ${x.nombre}`} onClick={() => correr(x.id, 1)} />
                  </span>
                  <Agarre {...agarre(x.id)} />
                </div>
              ) : <Link className="fila" href={x.ruta}>{cuerpo}</Link>}
            </li>
          );
        })}
      </ul>
      {buscado && filtrados.length === 0 && <p className="vacio">Nada con «{texto.trim()}». Probá con otra palabra.</p>}
      <p className="oculto" role="status">{dicho}</p>
    </>
  );
}

export function Archivados({ kind, items }: { kind: Editable; items: Array<{ id: string; nombre: string; cuando: string }> }) {
  const router = useRouter();
  const { uno, femenino } = TIPOS[kind];
  if (items.length === 0) return <p className="vacio">No hay nada archivado.</p>;
  return (
    <ul className="filas">
      {items.map((x) => (
        <li key={x.id} className="fila">
          <span className="cuerpo"><b>{x.nombre}</b><span>Archivad{femenino ? 'a' : 'o'} {x.cuando}</span></span>
          <Boton onClick={async () => {
            const r = await accion('documento.archivar', { id: x.id, archived: false });
            avisar(r.ok ? `Recuperaste est${femenino ? 'a' : 'e'} ${uno}. Está en borrador.` : r.message);
            router.refresh();
          }}>Recuperar</Boton>
        </li>
      ))}
    </ul>
  );
}
