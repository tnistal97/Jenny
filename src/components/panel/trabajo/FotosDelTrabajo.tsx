'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Project } from '@/domain/contenido';
import { avisarConDeshacer } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import type { EnEdicion } from '@/lib/panel/documento';
import { descripcionPropuesta, esPropuesta, estadoCorto, estadoDeFoto, faltaMarcar, type Foto, marcaDe, type MarcaDeCara } from '@/lib/panel/fotos';
import { useGuardador } from '@/lib/panel/guardador';
import { plural } from '@/lib/panel/palabras';
import { type FotoEnCola, quitar, reintentar, resumen, volverAIntentar } from '@/lib/panel/subidas';
import { Area } from '../campos';
import { elPeor, Guardado } from '../editor/Guardado';
import { Cara } from '../fotos/Cara';
import { ElegirFotos, MAXIMO_DE_FOTOS } from '../fotos/ElegirFotos';
import { Hoja } from '../Hoja';
import { Agarre, useOrden } from '../orden';
import { Boton } from '../piezas';
import type { FotosDelTrabajo as DelTrabajo } from './useFotosDelTrabajo';

type Puesta = Project['photos'][number] & { id: string };

export function FotosDelTrabajo({ e, fotos }: { e: EnEdicion<'proyecto'>; fotos: DelTrabajo }) {
  const { borrador, cambiar } = e;
  const [abierta, setAbierta] = useState<string | null>(null);
  const [dicho, setDicho] = useState('');
  const puestas: Puesta[] = borrador.photos.map((p) => ({ ...p, id: p.photoId }));
  const enCamino = fotos.enCola.filter((f) => !f.puesta);

  // Las que llegaron mientras ordenaba no están en la lista que movió: quedan al final.
  const reordenar = (ids: string[]) => cambiar((p) => ({ ...p, photos: [...ids.flatMap((id) => p.photos.find((x) => x.photoId === id) ?? []), ...p.photos.filter((x) => !ids.includes(x.photoId))] }));
  const { items: enOrden, caja, item, agarre, llevar } = useOrden(puestas, (ids, antes) => {
    reordenar(ids);
    const movida = ids.find((id, i) => id !== antes[i]);
    if (ids[0] !== antes[0]) setDicho('Cambió la tapa.'); else if (movida) setDicho('Cambió el orden.');
    avisarConDeshacer(ids[0] !== antes[0] ? 'Cambiaste la tapa.' : 'Cambiaste el orden.', () => reordenar(antes));
  });
  const lugar = abierta ? puestas.findIndex((p) => p.id === abierta) : -1;
  const sinMarcar = faltaMarcar(puestas.map((p) => fotos.porId.get(p.id)));

  return (
    <>
      <Avance fotos={fotos} />
      {puestas.length + enCamino.length > 0 && (
        <ul className="grilla-fotos" ref={caja}>
          {enOrden.map((p, i) => {
            const f = fotos.porId.get(p.id);
            const subida = fotos.enCola.find((x) => x.foto === p.id);
            const local = subida?.vista;
            return (
              <li key={p.id} {...item(p.id)}>
                <div className="con-agarre"><button type="button" className="foto" onClick={() => setAbierta(p.id)} aria-label={`Foto ${i + 1} de ${puestas.length}${i === 0 ? ', tapa' : ''}. ${f ? estadoDeFoto(f) : 'Preparándose'}. Abrir`}>
                  {f?.thumb || local ? <img src={f?.thumb ?? local!} alt="" style={{ objectPosition: f ? `${f.focal.x}% ${f.focal.y}%` : undefined }} /> : <span className="hueco" />}
                </button>
                {puestas.length > 1 && <Agarre {...agarre(p.id)} />}</div>
                {subida?.etapa === 'fallo' ? <Fallida foto={subida} /> : <small>{i === 0 && <b>Tapa</b>} {f && (f.blockers.includes('archivo') && subida ? 'Preparándose…' : f.blockers.length > 0 && !f.blockers.every((b) => b === 'descripcion') ? estadoCorto(f) : '')}</small>}
              </li>
            );
          })}
          {enCamino.map((f) => <EnCamino key={f.clave} foto={f} />)}
        </ul>
      )}
      <p className="oculto" role="status">{dicho}</p>
      <div className="junto">
        <ElegirFotos destino={e.doc.id} lugar={MAXIMO_DE_FOTOS - puestas.length - enCamino.length} className={`boton archivo${puestas.length + enCamino.length === 0 ? ' principal' : ''}`}>{puestas.length + enCamino.length === 0 ? 'Elegir fotos' : 'Sumar fotos'}</ElegirFotos>
        {puestas.length > 1 && <span className="chico suave">La primera es la tapa. Arrastralas o tocalas para cambiar el orden.</span>}
      </div>
      {sinMarcar && <p className="chico suave">{sinMarcar}</p>}
      {lugar >= 0 && (
        <UnaFoto e={e} foto={fotos.porId.get(abierta!)} puesta={puestas[lugar]!} lugar={lugar} total={puestas.length} alCerrar={() => setAbierta(null)} alCambiar={() => fotos.actualizar([abierta!])}
          llevar={(a) => llevar(abierta!, a)}
          alQuitar={() => {
            const antes = borrador;
            const quitada = borrador.photos[lugar]!;
            setAbierta(null);
            cambiar((p) => ({ ...p, photos: p.photos.filter((x) => x.photoId !== abierta), details: p.details.filter((x) => x.photoId !== abierta), notes: p.notes.map((n) => (n.point?.photoId === abierta ? { ...n, point: null } : n)) }));
            avisarConDeshacer(e.info.publicado ? 'La sacaste de este trabajo. En el sitio se ve hasta que publiques.' : 'La sacaste de este trabajo.', () => cambiar((p) => ({ ...p, photos: [...p.photos.slice(0, lugar), quitada, ...p.photos.slice(lugar)], details: antes.details, notes: antes.notes })));
          }} />
      )}
    </>
  );
}

/** «3 de 6», y qué pasa si se corta. */
function Avance({ fotos }: { fotos: DelTrabajo }) {
  const r = resumen(fotos.enCola);
  const avisos = fotos.enCola.filter((f) => f.aviso);
  if (!r.enCurso) return avisos.length ? <p className="chico suave" role="status">{avisos[0]!.aviso}</p> : null;
  return (
    <div className="avance">
      <progress max={1} value={r.avance} aria-label="Fotos que ya subieron" />
      <div className="extremos">
        <p role="status">
          {fotos.cortada ? <><b>Se cortó la conexión.</b> Van {r.subidas} de {r.total}. Sigue sola cuando vuelva.</>
            : r.subidas < r.total ? <><b className="cifra">Subieron {r.subidas} de {r.total}.</b> Mientras tanto, completá lo que sigue.</>
              : <><b>{r.total === 1 ? 'La foto ya subió.' : `Las ${r.total} fotos ya subieron.`}</b> Se {r.total === 1 ? 'está preparando' : `están preparando: van ${r.listas}`}.</>}
        </p>
        {fotos.cortada && <Boton onClick={reintentar}>Reintentar</Boton>}
      </div>
    </div>
  );
}

function EnCamino({ foto: f }: { foto: FotoEnCola }) {
  return (
    <li className="en-cola" data-etapa={f.etapa}>
      <span className="foto">{f.vista ? <img src={f.vista} alt="" /> : <span className="hueco" />}{f.etapa === 'subiendo' && <progress max={1} value={f.avance} aria-label={`Subiendo ${f.nombre}`} />}</span>
      {f.etapa === 'fallo' ? <Fallida foto={f} alSacar={() => quitar(f.clave)} /> : <small>{f.etapa === 'subiendo' ? 'Subiendo…' : 'En espera'}</small>}
    </li>
  );
}

/** Qué le pasó a una foto y cómo seguir. La que ya está en el trabajo se saca desde su hoja. */
function Fallida({ foto: f, alSacar }: { foto: FotoEnCola; alSacar?: () => void }) {
  return (
    <small className="falta">
      <span role="alert">{f.falla}</span>
      <span className="junto">
        {f.reintentable && <button type="button" className="texto-boton" onClick={() => volverAIntentar(f.clave)}>Reintentar</button>}
        {alSacar && <button type="button" className="texto-boton" onClick={alSacar}>Sacar</button>}
      </span>
    </small>
  );
}

interface UnaProps { e: EnEdicion<'proyecto'>; foto: Foto | undefined; puesta: Puesta; lugar: number; total: number; alCerrar: () => void; alCambiar: () => Promise<void>; llevar: (lugar: number) => void; alQuitar: () => void }
function UnaFoto({ e, foto, puesta, lugar, total, alCerrar, alCambiar, llevar, alQuitar }: UnaProps) {
  const propuesta = descripcionPropuesta(e.borrador.title.trim() || 'Trabajo', lugar, total);
  // La descripción y la cara son de la foto, no del trabajo: se guardan aparte.
  const [guardado, g] = useGuardador<{ alt: string } & MarcaDeCara, unknown>(`descripcion:${puesta.photoId}`, {
    inicial: { alt: esPropuesta(foto?.alt ?? null) ? '' : foto?.alt ?? '', ...(foto ? marcaDe(foto) : { focalX: 50, focalY: 35, faceWidth: null }) },
    // Una descripción que nadie escribió se propone recién al publicar, con el título definitivo.
    guardar: ({ alt, ...marca }, cerrando) => accion('foto.guardar', { ids: [puesta.photoId], fields: { ...(alt.trim() || !esPropuesta(foto?.alt ?? null) ? { alt: alt.trim() || propuesta } : {}), ...marca } }, { alCerrar: cerrando }),
    alGuardar: () => void alCambiar(),
  });
  const { alt } = guardado.valor;
  return (
    <Hoja titulo={`Foto ${lugar + 1} de ${total}`} alCerrar={alCerrar} arriba={<Guardado estado={elPeor(guardado.estado, e.guardado.estado)} />}>
      {foto && <Cara foto={foto} marca={guardado.valor} alCambiar={(m) => g.cambiar({ ...m })} />}
      {foto && <p className="chico"><b>{estadoDeFoto(foto)}</b></p>}
      {total > 1 && (
        <div className="junto">
          {lugar > 0 && <Boton onClick={() => llevar(0)}>Que sea la tapa</Boton>}
          <Boton disabled={lugar === 0} onClick={() => llevar(lugar - 1)}>Antes</Boton>
          <Boton disabled={lugar === total - 1} onClick={() => llevar(lugar + 1)}>Después</Boton>
        </div>
      )}
      <Area rotulo="Descripción para quien no puede verla" valor={alt} letras={300} alCambiar={(v) => g.cambiar({ alt: v })} problema={guardado.falla?.fields?.alt} placeholder={propuesta}
        ayuda={`La lee en voz alta el teléfono de una persona ciega, y también Google.${alt.trim() ? '' : ' Si no la escribís, va la que ves en gris.'}`} />
      <Area unRenglon rotulo="Texto debajo de la foto" valor={puesta.caption} letras={140} alCambiar={(caption) => e.cambiar((p) => ({ ...p, photos: p.photos.map((x) => (x.photoId === puesta.photoId ? { ...x, caption } : x)) }))} ayuda="Es opcional." />
      <div className="grupo-botones">
        {foto && <Link className="texto-boton" href={`/panel/fotos/${foto.id}/`}>Abrir su ficha: permisos y acercamientos</Link>}
        <button type="button" className="texto-boton" onClick={alQuitar}>Sacarla de este trabajo</button>
      </div>
      <p className="chico suave">{plural(total, 'foto', 'fotos')} en este trabajo. Sacarla de acá no la borra: queda en Fotos.{foto && <> <b>¿Te pidieron que la saques?</b> Con esto no alcanza: abrí su ficha y tocá «Retirar ya», que la baja del sitio en el momento.</>}</p>
    </Hoja>
  );
}
