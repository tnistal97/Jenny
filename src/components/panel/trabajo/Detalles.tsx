'use client';
// Qué parte se ve de la tapa, los acercamientos y las notas sobre la foto.
import { useState } from 'react';
import type { Project } from '@/domain/contenido';
import { avisar, avisarConDeshacer } from '@/lib/panel/avisos';
import type { EnEdicion } from '@/lib/panel/documento';
import { medirTono } from '@/lib/panel/tono';
import { Area, Elegir, Interruptor, Texto, Una } from '../campos';
import { Guardado } from '../editor/Guardado';
import { ElegirVista } from '../fotos/ElegirVista';
import { NuevoAcercamiento } from '../fotos/NuevoAcercamiento';
import { Punto } from '../fotos/Punto';
import { Hoja } from '../Hoja';
import { Boton } from '../piezas';
import type { FotosDelTrabajo } from './useFotosDelTrabajo';

export function Acercamientos({ e, fotos }: { e: EnEdicion<'proyecto'>; fotos: FotosDelTrabajo }) {
  const { borrador, cambiar, campos } = e;
  const [sumando, setSumando] = useState(false);
  const [nuevoEn, setNuevoEn] = useState<string | null>(null);
  const portada = fotos.fotos[0];
  const listas = fotos.fotos.filter((f) => f.views.length > 0);
  const puesto = (foto: string, vista: string) => borrador.details.some((d) => d.photoId === foto && d.view === vista);
  const disponibles = listas.flatMap((f) => f.views.filter((v) => v.id !== 'completa' && !puesto(f.id, v.id)).map((v) => ({ foto: f, vista: v })));
  const sumar = (photoId: string, view: string) => { cambiar((p) => ({ ...p, details: [...p.details, { photoId, view, caption: '' }].slice(0, 12) })); setSumando(false); };
  const enCual = nuevoEn ? fotos.porId.get(nuevoEn) : undefined;

  return (
    <>
      {portada && portada.views.length > 1 ? (
        <>
          <ElegirVista rotulo="La tapa en el celular" ayuda="Qué parte de la foto se ve." vistas={portada.views} valor={borrador.coverVertical} alCambiar={(coverVertical) => cambiar({ coverVertical })} />
          <ElegirVista rotulo="La tapa en la computadora" ayuda="Qué parte de la foto se ve en los lugares anchos." vistas={portada.views} valor={borrador.coverHorizontal} alCambiar={(coverHorizontal) => cambiar({ coverHorizontal })} />
        </>
      ) : <p className="chico suave">La tapa usa la foto entera. Si creás un acercamiento, también lo podés elegir de tapa.</p>}

      <div className="campo">
        <span className="rotulo">Acercamientos que se muestran</span>
        {borrador.details.length === 0 ? <p className="ayuda">Ninguno todavía. Un primer plano de los ojos o de la piel muestra tu trabajo mejor que la foto entera.</p> : (
          <ul className="detalles">
            {borrador.details.map((d, i) => {
              const v = fotos.porId.get(d.photoId)?.views.find((x) => x.id === d.view);
              return (
                <li key={`${d.photoId}/${d.view}`}>
                  {v ? <img src={v.mini} alt={v.alt} loading="lazy" /> : <span className="hueco" />}
                  <div>
                    <Area unRenglon rotulo={`${v?.name ?? 'Acercamiento'}: texto de abajo`} valor={d.caption} letras={140} problema={campos[`details.${i}.caption`]} alCambiar={(caption) => cambiar((p) => ({ ...p, details: p.details.map((x, n) => (n === i ? { ...x, caption } : x)) }))} />
                    <button type="button" className="texto-boton" onClick={() => { const antes = borrador.details; cambiar((p) => ({ ...p, details: p.details.filter((_, n) => n !== i) })); avisarConDeshacer('Sacaste el acercamiento.', () => cambiar({ details: antes })); }}>Sacar</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div><Boton disabled={listas.length === 0} onClick={() => setSumando(true)}>Sumar un acercamiento</Boton></div>
      </div>

      {sumando && !enCual && (
        <Hoja titulo="Sumar un acercamiento" alCerrar={() => setSumando(false)}>
          {disponibles.length > 0 && (
            <div className="campo">
              <span className="rotulo">Los que ya están hechos</span>
              <div className="vistas">{disponibles.map(({ foto, vista }) => (
                <button key={`${foto.id}/${vista.id}`} type="button" className="vista" onClick={() => sumar(foto.id, vista.id)}><img src={vista.mini} alt="" loading="lazy" style={{ aspectRatio: `${vista.width} / ${vista.height}` }} /><span>{vista.name}</span></button>
              ))}</div>
            </div>
          )}
          <div className="campo">
            <span className="rotulo">{listas.length === 1 ? 'O marcá uno nuevo' : 'O marcá uno nuevo: ¿en qué foto?'}</span>
            <div className="vistas">{listas.map((f, i) => <button key={f.id} type="button" className="vista" onClick={() => setNuevoEn(f.id)}><img src={f.thumb!} alt="" /><span>Foto {i + 1}</span></button>)}</div>
          </div>
        </Hoja>
      )}
      {enCual && <NuevoAcercamiento foto={enCual} alCerrar={() => { setNuevoEn(null); setSumando(false); }} alCrear={(vista) => { sumar(enCual.id, vista); setNuevoEn(null); void fotos.actualizar([enCual.id]); }} />}
    </>
  );
}

type Nota = Project['notes'][number];
const RASGOS = ['Ojos', 'Delineado', 'Cejas', 'Piel', 'Labios'] as const;

export function Notas({ e, fotos }: { e: EnEdicion<'proyecto'>; fotos: FotosDelTrabajo }) {
  const { borrador, cambiar } = e;
  const [abierta, setAbierta] = useState<number | null>(null);
  const editar = (i: number, c: Partial<Nota>) => cambiar((p) => ({ ...p, notes: p.notes.map((x, n) => (n === i ? { ...x, ...c } : x)) }));
  /** El color sale de la foto: el sitio dice que está medido ahí. */
  const medir = async (i: number, src: string, x: number, y: number) => { try { editar(i, { tone: await medirTono(src, x, y) }); } catch { avisar('No se pudo medir el color. Probá de nuevo.'); } };
  const nota = abierta === null ? undefined : borrador.notes[abierta];
  const marcada = nota?.point ? fotos.porId.get(nota.point.photoId) : undefined;
  const entera = marcada?.views[0];
  return (
    <>
      <p className="parrafo chico suave">Son las explicaciones que aparecen sobre la foto: qué hay en los ojos, en la piel, en los labios. Las escribió el equipo mirando las fotos: corregilas con tus palabras.</p>
      {borrador.notes.length > 0 && (
        <>
          <ul className="filas">
            {borrador.notes.map((n, i) => (
              <li key={i}><button type="button" className="fila abre" onClick={() => setAbierta(i)}>{n.tone && <span className="tono" style={{ background: n.tone }} />}<span className="cuerpo"><b>{n.trait || 'Sin rasgo'}</b><span>{n.text || 'Falta el texto'}</span></span></button></li>
            ))}
          </ul>
          <Interruptor rotulo="Las leí y estoy de acuerdo" valor={borrador.notesApproved} alCambiar={(notesApproved) => cambiar({ notesApproved })} ayuda="Sin esto, las notas no se ven en el sitio." />
        </>
      )}
      <div><Boton disabled={borrador.notes.length >= 8} onClick={() => { cambiar((p) => ({ ...p, notes: [...p.notes, { trait: '', text: '', point: null, tone: null, other: false }] })); setAbierta(borrador.notes.length); }}>Sumar una nota</Boton></div>
      {nota && abierta !== null && (
        <Hoja titulo="Nota sobre la foto" alCerrar={() => setAbierta(null)} arriba={<Guardado estado={e.guardado.estado} />}>
          <Una rotulo="De qué habla" valor={RASGOS.find((r) => r === nota.trait) ?? 'otro'} alCambiar={(v) => editar(abierta, { trait: v === 'otro' ? '' : v })} opciones={[...RASGOS.map((r) => [r, r] as const), ['otro', 'Otra cosa']]} />
          {!RASGOS.some((r) => r === nota.trait) && <Texto rotulo="¿De qué?" valor={nota.trait} letras={30} alCambiar={(trait) => editar(abierta, { trait })} />}
          <Area rotulo="Qué se ve" valor={nota.text} letras={180} alCambiar={(text) => editar(abierta, { text })} />
          {fotos.fotos.length > 0 && (
            <Elegir rotulo="Dónde se marca" valor={nota.point?.photoId ?? ''} alCambiar={(photoId) => editar(abierta, { point: photoId ? { photoId, x: 0.5, y: 0.35 } : null })} opciones={[['', 'No se marca en ninguna foto'], ...fotos.fotos.map((f, i) => [f.id, `En la foto ${i + 1}`] as const)]} />
          )}
          {nota.point && entera && <Punto que="El punto" src={entera.src} ancho={entera.width} alto={entera.height} alt={entera.alt} x={nota.point.x} y={nota.point.y} alCambiar={({ x, y }) => { editar(abierta, { point: { photoId: nota.point!.photoId, x, y } }); if (nota.tone !== null) void medir(abierta, entera.src, x, y); }} />}
          <Interruptor rotulo="La hizo otra persona del equipo" valor={nota.other} alCambiar={(other) => editar(abierta, { other, ...(other ? { tone: null } : {}) })} ayuda="El peinado, por ejemplo. En el sitio se dice aparte, para que nadie crea que es tuyo." />
          {nota.point && entera && !nota.other && (
            <div className="grupo">
              <Interruptor rotulo="Mostrar el color" valor={nota.tone !== null} alCambiar={(si) => { if (si) void medir(abierta, entera.src, nota.point!.x, nota.point!.y); else editar(abierta, { tone: null }); }} ayuda="No se elige: se mide en la foto, en el punto que marcaste. Si no es el que querías, mové el punto." />
              {nota.tone !== null && <p className="junto"><span className="tono" style={{ background: nota.tone }} aria-hidden="true" /> <span className="chico suave">Este es el color del punto.</span></p>}
            </div>
          )}
          <div className="grupo-botones"><button type="button" className="texto-boton" onClick={() => { const antes = borrador.notes; setAbierta(null); cambiar((p) => ({ ...p, notes: p.notes.filter((_, n) => n !== abierta) })); avisarConDeshacer('Sacaste la nota.', () => cambiar({ notes: antes })); }}>Sacar esta nota</button></div>
        </Hoja>
      )}
    </>
  );
}
