'use client';
// Un trabajo del portfolio. Arriba, lo que hace falta para publicarlo, en el orden en que se completa mientras
// suben las fotos; abajo, plegado, lo que lo mejora.
import { useCallback, useState } from 'react';
import type { Project } from '@/domain/contenido';
import { TRAIT_LABEL, TRAITS } from '@/domain/estados';
import { ok, type Result } from '@/domain/resultado';
import { wordFrom } from '@/domain/sitio';
import { formatMonth } from '@/lib/fechas';
import { accion } from '@/lib/panel/cliente';
import { type Abierto, useDocumento } from '@/lib/panel/documento';
import { descripcionPropuesta, esPropuesta, type Falta, faltaEnFotos, type Foto } from '@/lib/panel/fotos';
import type { EstadoGuardado } from '@/lib/panel/guardador';
import { diaCompleto, OFICIO } from '@/lib/panel/palabras';
import { Area, Elegir, Fichas, Interruptor, Opciones, Texto } from '../campos';
import { Buscadores, Direccion } from '../editor/Buscadores';
import { DE_UNA_FOTO, MarcoDeEditor } from '../editor/Marco';
import { Plegable } from '../editor/Plegable';
import { Permisos } from '../fotos/Permisos';
import { Boton } from '../piezas';
import { Acercamientos, Notas } from './Detalles';
import { Equipo } from './Equipo';
import { FotosDelTrabajo } from './FotosDelTrabajo';
import { useFotosDelTrabajo } from './useFotosDelTrabajo';

/** Lo que dice el servidor, con el lugar de la pantalla donde se arregla. Las fotos se cuentan aparte, juntas. */
function ubicar(texto: string): Falta | null {
  if (DE_UNA_FOTO.test(texto)) return null;
  const ir = /título/.test(texto) ? 'titulo' : /foto/.test(texto) ? 'fotos' : /mirar primero|hiciste vos/.test(texto) ? 'oficio' : /crédito|acreditada/.test(texto) ? 'equipo' : /salida/.test(texto) ? 'salida' : 'titulo';
  return { texto, ir };
}
const esProvisoria = (clave: string) => /^trabajo(-\d+)?$/.test(clave);

interface Props { abierto: Abierto<'proyecto'>; fotos: Foto[]; categorias: Array<{ key: string; name: string; rule: string }>; otros: Array<{ key: string; title: string }> }

export function EditorDeTrabajo({ abierto, fotos: iniciales, categorias, otros }: Props) {
  const e = useDocumento(abierto);
  const fotos = useFotosDelTrabajo(e, iniciales);
  const { borrador, cambiar, campos, info, doc } = e;
  const titulo = borrador.title.trim();
  const { enCamino } = fotos;
  const [permisos, setPermisos] = useState<{ estado: EstadoGuardado; frenado: boolean }>({ estado: 'al_dia', frenado: false });
  const alEstado = useCallback((estado: EstadoGuardado, frenado: boolean) => setPermisos({ estado, frenado }), []);

  const faltan: Falta[] = [
    ...(enCamino ? [{ texto: enCamino === 1 ? 'Falta que termine de subir una foto.' : 'Falta que terminen de subir las fotos.', ir: 'fotos' }] : faltaEnFotos(fotos.fotos, permisos.frenado)),
    ...info.faltan.flatMap((t) => ubicar(t) ?? []).filter((f) => !(enCamino && f.ir === 'fotos')),
  ];

  async function antesDePublicar(): Promise<Result<unknown>> {
    const { title, photos } = doc.guardador.leer().valor;
    const titulo = title.trim();
    // La descripción que nadie escribió se propone sola: «Lila metalizado, foto 2 de 6».
    const lista = photos.flatMap((p) => fotos.porId.get(p.photoId) ?? []);
    const cambiadas: string[] = [];
    for (const [i, f] of lista.entries()) {
      const alt = descripcionPropuesta(titulo, i, lista.length);
      if (!esPropuesta(f.alt) || f.alt === alt) continue;
      const r = await accion('foto.guardar', { ids: [f.id], fields: { alt } });
      if (!r.ok) return r;
      cambiadas.push(f.id);
    }
    if (cambiadas.length) await fotos.actualizar(cambiadas);
    // Se creó sin título: la primera vez que se publica, la dirección sale de él.
    const { publicado, key } = doc.info.leer();
    if (!publicado && esProvisoria(key)) {
      for (const cola of ['', ' 2', ' 3', ' 4', ' 5']) {
        const r = await accion('documento.direccion', { id: doc.id, key: titulo + cola });
        if (r.ok) { doc.info.poner((x) => ({ ...x, key: r.data.key })); break; }
        if (r.code !== 'repetida') return r;
      }
    }
    return ok(undefined);
  }

  const bloqueadas = fotos.fotos.filter((f) => f.blockers.length > 0).length;
  const seVeMal = !info.publicado || enCamino || !bloqueadas ? null
    : bloqueadas === fotos.fotos.length ? 'Publicado, pero no se ve en el sitio' : `Publicado, sin ${bloqueadas === 1 ? 'una foto que no se puede' : `${bloqueadas} fotos que no se pueden`} mostrar`;
  const categoria = categorias.find((c) => c.key === borrador.category);
  return (
    <MarcoDeEditor e={e} titulo={titulo || (info.publicado ? 'Trabajo sin título' : 'Nuevo trabajo')} ademas={permisos.estado} pagina={(clave) => `/portfolio/${clave}/`} faltan={faltan} antesDePublicar={antesDePublicar} alRechazar={() => fotos.actualizar(borrador.photos.map((f) => f.photoId))} seVeMal={seVeMal}
      nadaQueVer={fotos.fotos.some((f) => f.views.length > 0) ? null : 'Para ver cómo queda hace falta al menos una foto lista.'}>
      <section className="seccion" id="fotos">
        <h2>Fotos</h2>
        <FotosDelTrabajo e={e} fotos={fotos} />
      </section>

      <section className="seccion" id="oficio">
        <Fichas rotulo="¿Qué hiciste vos?" valores={borrador.crafts} alCambiar={(crafts) => cambiar({ crafts })} opciones={(['makeup', 'hair', 'brows'] as const).map((c) => [c, OFICIO[c]])}
          ayuda="De acá sale tu crédito. Si el pelo lo hizo otra persona, no lo marques." />
        <Fichas rotulo="¿Qué hay que mirar primero?" valores={borrador.traits} alCambiar={(traits) => cambiar({ traits })} opciones={TRAITS.map((t) => [t, TRAIT_LABEL[t]])}
          ayuda="Lo que más se luce. Sirve para que la gente encuentre trabajos parecidos." />
      </section>

      <section className="seccion" id="titulo">
        <Texto rotulo="Título" valor={borrador.title} letras={60} alCambiar={(title) => cambiar({ title })} problema={campos.title} autoCapitalize="sentences" enterKeyHint="next" ayuda="Lo que se ve, sin nombres de personas: «Lila metalizado», «Labio coral»." />
        <Texto rotulo="La palabra del cartel" valor={borrador.word} letras={12} alCambiar={(word) => cambiar({ word })} problema={campos.word} autoCapitalize="sentences" enterKeyHint="next" placeholder={borrador.title ? wordFrom(borrador.title) : 'Lila'}
          ayuda="La que se lee enorme al lado de la foto. Si la dejás vacía, sale del título." />
        <Area unRenglon rotulo="Una frase" valor={borrador.summary} letras={160} alCambiar={(summary) => cambiar({ summary })} problema={campos.summary} rows={2} autoCapitalize="sentences" ayuda="Es opcional." />
      </section>

      <section className="seccion" id="equipo">
        <h2>¿Quién más trabajó?</h2>
        <Equipo e={e} />
      </section>

      <section className="seccion" id="permisos">
        <header><h2>Permisos</h2><p className="chico suave parrafo">Una vez para todas las fotos de este trabajo. Sin los dos, queda en borrador.</p></header>
        <Permisos de={doc.id} fotos={fotos.fotos} enCamino={enCamino} alGuardar={(ids) => void fotos.actualizar(ids)} alEstado={alEstado} />
      </section>

      <section className="seccion mas-datos">
        <header><h2>Para que rinda más</h2><p className="chico suave">Nada de esto hace falta para publicar.</p></header>
        <div>
          <Plegable titulo="Dónde aparece" resumen={[categoria?.name, borrador.featured && 'destacado', borrador.date && formatMonth(borrador.date)].filter(Boolean).join(' · ') || 'Categoría, destacado y fecha'}>
            <Elegir rotulo="Categoría" valor={borrador.category} alCambiar={(category) => cambiar({ category })} opciones={[['', 'Sin categoría'], ...categorias.map((c) => [c.key, c.name] as const)]} ayuda={categoria?.rule} />
            <Interruptor rotulo="Destacarlo" valor={borrador.featured} alCambiar={(featured) => cambiar({ featured })} ayuda="Sale entre los primeros y en Inicio." />
            <Texto rotulo="Mes" type="month" valor={borrador.date ?? ''} alCambiar={(v) => cambiar({ date: v || null })} problema={campos.date} ayuda="Cuándo se hizo o se publicó. Es opcional: se muestra como «Junio de 2026»." />
            <Opciones rotulo="El botón de la página" valor={borrador.audience} alCambiar={(audience) => cambiar({ audience })} opciones={[['clienta', 'Consultar por WhatsApp', 'Para trabajos que buscaría una clienta.'], ['produccion', 'Pedir presupuesto', 'Para trabajos que buscaría una marca o una productora.']]} />
          </Plegable>
          <Plegable titulo="Contalo con tus palabras" resumen={borrador.story.trim() ? 'Ya tiene relato' : 'Lo único que la foto no puede decir'}>
            <Area rotulo="Qué te pidieron y cómo lo resolviste" valor={borrador.story} letras={900} alCambiar={(story) => cambiar({ story })} problema={campos.story} ayuda="Con dos o tres oraciones alcanza. Podés dictarlo con el micrófono del teclado. Un trabajo con relato puede aparecer en Google." />
            <Area rotulo="Descripción de lo que se ve" valor={borrador.description} letras={1200} alCambiar={(description) => cambiar({ description })} problema={campos.description} />
          </Plegable>
          <Plegable titulo="Tapa y acercamientos" id="acercamientos" resumen={borrador.details.length ? `${borrador.details.length === 1 ? 'Un acercamiento' : `${borrador.details.length} acercamientos`}` : 'Ojos, piel y labios de cerca'}>
            <Acercamientos e={e} fotos={fotos} />
          </Plegable>
          <Plegable titulo="Notas sobre la foto" resumen={borrador.notes.length === 0 ? 'Ninguna' : borrador.notesApproved ? `${borrador.notes.length}, aprobadas` : `${borrador.notes.length}, sin leer: todavía no se ven`}>
            <Notas e={e} fotos={fotos} />
          </Plegable>
          <Plegable titulo="Instagram" resumen={borrador.instagramUrl ? (borrador.showInstagram ? 'Enlazado' : 'Cargado, no se muestra') : 'La publicación original'}>
            <Texto rotulo="Enlace de la publicación" type="url" inputMode="url" valor={borrador.instagramUrl ?? ''} alCambiar={(v) => cambiar({ instagramUrl: v.trim() || null })} problema={campos.instagramUrl} autoCapitalize="none" autoCorrect="off" placeholder="https://www.instagram.com/p/…" />
            <Interruptor rotulo="Mostrar el enlace" valor={borrador.showInstagram} alCambiar={(showInstagram) => cambiar({ showInstagram })} ayuda="La publicación nombra a otras personas: prendelo cuando esos créditos estén confirmados." />
          </Plegable>
          <Plegable titulo="Trabajos parecidos" resumen={borrador.related.length ? borrador.related.map((r) => otros.find((o) => o.key === r.key)?.title ?? r.key).join(', ') : 'Para que siga mirando'}>
            <Parecidos borrador={borrador} cambiar={cambiar} otros={otros} />
          </Plegable>
          <Plegable titulo="Google y dirección" resumen={borrador.seo.index ? 'Puede aparecer en Google' : 'No aparece en Google'}>
            <Buscadores seo={borrador.seo} alCambiar={(seo) => cambiar({ seo })} campos={campos} propuesta={{ title: `${titulo || 'Título'} | Jenny Rojas`, description: borrador.summary }}
              ayudaDeIndex={borrador.story.trim() ? 'Aparece como una página aparte en los resultados.' : 'Solo aparece si además contás algo en «Contalo con tus palabras».'} />
            <Direccion id={doc.id} base="/portfolio/" clave={info.key} publicado={info.publicado} alCambiar={(key) => doc.info.poner((x) => ({ ...x, key }))} />
          </Plegable>
          <Plegable titulo="Fecha de salida" id="salida" resumen={borrador.embargo ? `No publicar antes del ${diaCompleto(borrador.embargo)}` : 'Si la producción pidió esperar'}>
            <Texto rotulo="No publicar antes del" type="date" valor={borrador.embargo ?? ''} alCambiar={(v) => cambiar({ embargo: v || null })} problema={campos.embargo} ayuda="Hasta ese día el panel no te deja publicarlo por error." />
          </Plegable>
          {borrador.pending.length > 0 && (
            <Plegable titulo="Preguntas para vos" resumen={borrador.pending.length === 1 ? 'Una sin contestar' : `${borrador.pending.length} sin contestar`}>
              <ul className="filas">{borrador.pending.map((p) => <li key={p} className="fila"><span className="cuerpo">{p}</span><Boton onClick={() => cambiar((x: Project) => ({ ...x, pending: x.pending.filter((y) => y !== p) }))}>Resuelta</Boton></li>)}</ul>
              <p className="chico suave">Las anotó el equipo. Solo se ven acá.</p>
            </Plegable>
          )}
        </div>
      </section>
    </MarcoDeEditor>
  );
}

function Parecidos({ borrador, cambiar, otros }: { borrador: Project; cambiar: (c: Partial<Project>) => void; otros: Props['otros'] }) {
  const libres = otros.filter((o) => !borrador.related.some((r) => r.key === o.key));
  return (
    <>
      {borrador.related.map((r, i) => (
        <div key={r.key} className="grupo">
          <div className="extremos"><b>{otros.find((o) => o.key === r.key)?.title ?? 'Ya no está publicado'}</b><button type="button" className="texto-boton" onClick={() => cambiar({ related: borrador.related.filter((_, n) => n !== i) })}>Sacar</button></div>
          <Texto rotulo="Por qué se parece" valor={r.reason} letras={80} alCambiar={(reason) => cambiar({ related: borrador.related.map((x, n) => (n === i ? { ...x, reason } : x)) })} placeholder="Otra sombra metalizada" />
        </div>
      ))}
      {borrador.related.length < 6 && libres.length > 0 && (
        <Elegir rotulo="Sumar un trabajo" valor="" alCambiar={(key) => { if (key) cambiar({ related: [...borrador.related, { key, reason: '' }] }); }} opciones={[['', 'Elegí uno'], ...libres.map((o) => [o.key, o.title] as const)]} />
      )}
      {otros.length === 0 && <p className="suave">Cuando haya otro trabajo publicado, lo vas a poder elegir acá.</p>}
    </>
  );
}
