'use client';
// Lo que comparten todos los editores: se guarda solo, dice qué falta en palabras, muestra cómo queda y publica.
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { fail, ok, type Result } from '@/domain/resultado';
import { avisar, avisarConDeshacer } from '@/lib/panel/avisos';
import { accion, insistir, SIN_CONEXION } from '@/lib/panel/cliente';
import { type EnEdicion, sacar } from '@/lib/panel/documento';
import { useEnvio } from '@/lib/panel/envio';
import { estrenar } from '@/lib/panel/estrenar';
import type { Falta } from '@/lib/panel/fotos';
import { type EstadoGuardado, guardarTodo } from '@/lib/panel/guardador';
import { enGenero, momento, plural, SITUACION } from '@/lib/panel/palabras';
import { type Editable, TIPOS } from '@/lib/panel/tipos';
import { Hoja } from '../Hoja';
import { Pantalla } from '../Pantalla';
import { Boton, Falla } from '../piezas';
import { elPeor, Guardado, Recuperable } from './Guardado';
import { VistaPrevia } from './VistaPrevia';

/** Así empieza cada frase del servidor sobre una foto (src/server/fotos/permisos.ts). */
export const DE_UNA_FOTO = /^(A la|La) foto \d+/;

interface Props<K extends Editable> {
  e: EnEdicion<K>;
  titulo: string;
  volver?: { texto: string; ruta: string };
  /** La página donde se ve. Depende de la dirección, que puede cambiar al publicar por primera vez. */
  pagina: (clave: string) => string;
  /** Por qué todavía no hay nada para mostrar en la vista previa. */
  nadaQueVer?: string | null;
  /** Está publicado, pero no como ella cree: hay fotos que no se pueden mostrar. */
  seVeMal?: string | null;
  faltan: Falta[];
  /** Se corre con todo guardado, justo antes de publicar. */
  antesDePublicar?: () => Promise<Result<unknown>>;
  /** El servidor dijo que falta algo que esta pantalla no sabía: que se ponga al día. */
  alRechazar?: () => Promise<void>;
  /** Las páginas fijas no se ocultan ni se archivan. */
  fija?: boolean;
  /** Esta pantalla guarda además otra cosa: arriba se ve la que está más lejos de estar lista. */
  ademas?: EstadoGuardado;
  children: ReactNode;
}

export function MarcoDeEditor<K extends Editable>({ e, titulo, volver, pagina, nadaQueVer, seVeMal, faltan, antesDePublicar, alRechazar, fija, ademas = 'al_dia', children }: Props<K>) {
  const router = useRouter();
  const { doc, guardado, info, estado } = e;
  const tipo = TIPOS[doc.kind];
  const [hoja, setHoja] = useState<'faltan' | 'vista' | 'versiones' | null>(null);
  const { ocupado, falla, enviar, mostrarFalla } = useEnvio();
  const nadaNuevo = estado === 'publicado';

  async function publicar() {
    const r = await enviar(async (): Promise<Result<unknown>> => {
      await guardarTodo();
      if (!(await doc.guardador.guardarYa())) return doc.guardador.leer().falla ?? SIN_CONEXION;
      // Recién ahora se sabe qué falta: lo último que escribió puede haber sido justo eso.
      const falta = doc.info.leer().faltan.find((t) => !DE_UNA_FOTO.test(t));
      if (falta) return fail('incompleto', falta);
      const listo = antesDePublicar ? await antesDePublicar() : ok(undefined);
      return listo.ok ? doc.publicar() : listo;
    });
    if (!r) return;
    if (!r.ok) {
      if (r.code === 'incompleto') { await alRechazar?.(); setHoja('faltan'); }
      return;
    }
    const ruta = pagina(doc.info.leer().key);
    avisar(`${enGenero('Publicado', tipo.femenino)}. Ya se ve en el sitio.`, { enlace: { texto: 'Verlo', ruta } });
    estrenar(ruta);
    router.refresh();
  }
  async function ver() {
    if (nadaQueVer) { avisar(nadaQueVer); return; }
    await guardarTodo();
    if (await doc.guardador.guardarYa()) setHoja('vista'); else mostrarFalla(doc.guardador.leer().falla);
  }

  return (
    <Pantalla volver={volver ?? { texto: tipo.muchos, ruta: tipo.ruta }} titulo={titulo} arriba={<Guardado estado={elPeor(guardado.estado, ademas)} />}
      bajada={<>
        {seVeMal ? <b className="falta">{seVeMal}</b> : enGenero(SITUACION[estado], tipo.femenino)}
        {(seVeMal || !nadaNuevo) && faltan.length > 0 && <>. <button type="button" className="enlinea" onClick={() => setHoja('faltan')}>{seVeMal ? 'Ver qué falta' : faltan.length === 1 ? 'Falta una cosa para publicar' : `Faltan ${faltan.length} cosas para publicar`}</button></>}
      </>}>
      <Recuperable foto={guardado} recuperar={doc.guardador.recuperar} olvidar={doc.guardador.olvidar} />
      {guardado.estado === 'conflicto' && (
        <div className="nota problema" role="alert">
          <p>Esto se cambió desde otro lado mientras lo editabas. ¿Con cuál te quedás?</p>
          <div className="junto">
            <Boton onClick={() => void doc.quedarseConEsto()}>Con lo que tengo acá</Boton>
            <Boton onClick={() => { doc.guardador.adoptar(guardado.valor); router.refresh(); }}>Con lo del otro lado</Boton>
          </div>
        </div>
      )}
      {children}

      <OtrasCosas e={e} fija={fija} abrirVersiones={() => setHoja('versiones')} />

      <div className="acciones-fijas">
        <Falla falla={falla?.code === 'incompleto' ? null : falla} />
        <div>
          <Boton onClick={() => void ver()}>Ver cómo queda</Boton>
          {nadaNuevo ? <span className="al-dia">{enGenero('Publicado', tipo.femenino)}</span> : <Boton principal ocupado={ocupado} mientras="Publicando…" onClick={() => void publicar()}>{info.publicado ? 'Publicar cambios' : 'Publicar'}</Boton>}
        </div>
      </div>

      {hoja === 'faltan' && (
        <Hoja titulo={nadaNuevo ? 'Para que se vea falta' : 'Para publicar falta'} alCerrar={() => setHoja(null)}>
          {faltan.length === 0 && <p>{falla?.message ?? 'Ya no falta nada: podés publicar.'}</p>}
          <ul className="filas" hidden={faltan.length === 0}>
            {faltan.map((f) => (
              <li key={f.texto}><button type="button" className="fila abre" onClick={() => { setHoja(null); irA(f.ir); }}><span className="cuerpo">{f.texto}</span></button></li>
            ))}
          </ul>
          {!info.publicado && <p className="chico suave">Mientras tanto queda guardado como borrador: solo se ve acá.</p>}
        </Hoja>
      )}
      {hoja === 'vista' && <VistaPrevia ruta={pagina(info.key)} alCerrar={() => setHoja(null)} />}
      {hoja === 'versiones' && <Versiones id={doc.id} alCerrar={() => setHoja(null)} alTraer={() => { setHoja(null); avisar('Está en el borrador. Miralo y, si te sirve, publicalo.'); router.refresh(); }} />}
    </Pantalla>
  );
}

/** Lleva a una sección, la abre si estaba cerrada y deja el foco ahí. */
export function irA(id: string) {
  const s = document.getElementById(id);
  if (!s) return;
  const plegada = s.closest('details');
  if (plegada) plegada.open = true;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Un instante después: primero se cierra la hoja y el foco vuelve a la pantalla.
  setTimeout(() => {
    s.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
    s.querySelector<HTMLElement>('input, textarea, select, button')?.focus({ preventScroll: true });
  }, 60);
}

function OtrasCosas<K extends Editable>({ e, fija, abrirVersiones }: { e: EnEdicion<K>; fija?: boolean; abrirVersiones: () => void }) {
  const router = useRouter();
  const { doc, info, guardado } = e;
  const tipo = TIPOS[doc.kind];
  const { ocupado, falla, enviar, mostrarFalla } = useEnvio();
  const o = tipo.femenino ? 'a' : 'o';
  /** Antes de sacarlo o de volver atrás, lo último que escribió tiene que estar guardado. */
  const alDia = async () => { const si = await doc.guardador.guardarYa(); if (!si) mostrarFalla(doc.guardador.leer().falla); return si; };

  async function quitar(modo: 'ocultar' | 'archivar') {
    if (!(await alDia())) return;
    const { publicado, pendientes } = doc.info.leer();
    const r = await enviar(() => sacar({ id: doc.id, kind: doc.kind, publicado, pendientes, draft: doc.guardador.leer().valor }, modo));
    if (!r?.ok) return;
    avisarConDeshacer(modo === 'ocultar' ? 'Ya no se ve en el sitio.' : `Archivad${o}.`, () => void r.data.deshacer().then((v) => { avisar(v.ok ? 'Listo, quedó como estaba.' : v.message); router.refresh(); }));
    if (modo === 'archivar') router.push(tipo.ruta);
    router.refresh();
  }
  async function descartar() {
    if (!(await alDia())) return;
    const antes = doc.guardador.leer().valor;
    const r = await enviar(() => accion('documento.descartar', { id: doc.id }));
    if (!r?.ok) return;
    router.refresh();
    avisarConDeshacer('Volvió a lo que está publicado.', () => { doc.guardador.cambiar(() => antes); void doc.guardador.guardarYa(); });
  }
  const pendientes = info.publicado && (info.pendientes || guardado.estado === 'pendiente');
  if (!info.publicado && fija) return null;
  return (
    <section className="seccion otras">
      <h2 className="oculto">Otras cosas</h2>
      <Falla falla={falla} />
      {pendientes && <button type="button" className="texto-boton" disabled={ocupado} onClick={() => void descartar()}>Descartar los cambios sin publicar</button>}
      {info.publicado && <button type="button" className="texto-boton" onClick={abrirVersiones}>Versiones anteriores</button>}
      {info.publicado && !fija && <button type="button" className="texto-boton" disabled={ocupado} onClick={() => void quitar('ocultar')}>Ocultar del sitio</button>}
      {!fija && <button type="button" className="texto-boton" disabled={ocupado} onClick={() => void quitar('archivar')}>Archivar est{tipo.femenino ? 'a' : 'e'} {tipo.uno}</button>}
    </section>
  );
}

function Versiones({ id, alCerrar, alTraer }: { id: string; alCerrar: () => void; alTraer: () => void }) {
  const [lista, setLista] = useState<Array<{ id: number; createdAt: string; current: boolean }> | null>(null);
  const { ocupado, falla, enviar } = useEnvio();
  useEffect(() => {
    let sigue = true;
    void insistir(() => accion('documento.versiones', { id })).then((r) => { if (sigue) setLista(r.ok ? r.data : []); });
    return () => { sigue = false; };
  }, [id]);
  return (
    <Hoja titulo="Versiones anteriores" alCerrar={alCerrar}>
      <p className="chico suave">Cada vez que publicás queda guardada una versión, hasta {plural(20, 'versión', 'versiones')}. Traer una no cambia el sitio: la deja en el borrador para que la mires.</p>
      <Falla falla={falla} />
      {!lista ? <p role="status">Buscando…</p> : lista.length === 0 ? <p>Todavía no hay versiones guardadas.</p> : (
        <ul className="filas">
          {lista.map((v, i) => (
            <li key={v.id} className="fila">
              {/* Publicar dos veces lo mismo deja dos versiones iguales: la que se ve es la más nueva. */}
              <span className="cuerpo"><b>{momento(v.createdAt)}</b>{v.current && <span>{i === lista.findIndex((x) => x.current) ? 'Es la que se ve ahora' : 'Igual a la de ahora'}</span>}</span>
              {!v.current && <Boton ocupado={ocupado} onClick={async () => { const r = await enviar(() => accion('documento.restaurar', { id, version: v.id })); if (r?.ok) alTraer(); }}>Traer</Boton>}
            </li>
          ))}
        </ul>
      )}
    </Hoja>
  );
}
