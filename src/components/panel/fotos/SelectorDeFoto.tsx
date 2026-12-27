'use client';
import { useEffect, useState } from 'react';
import type { PhotoRef } from '@/domain/contenido';
import { useAlmacen } from '@/lib/panel/almacen';
import { accion, insistir } from '@/lib/panel/cliente';
import { type FotoParaElegir, paraElegir } from '@/lib/panel/fotos';
import { cola, quitar, reintentar, SUELTAS } from '@/lib/panel/subidas';
import { Hoja } from '../Hoja';
import { Boton } from '../piezas';
import { ElegirFotos } from './ElegirFotos';
import { ElegirVista } from './ElegirVista';

interface Props {
  rotulo: string; ayuda?: string; problema?: string;
  valor: PhotoRef | null; alCambiar: (v: PhotoRef | null) => void;
  fotos: readonly FotoParaElegir[];
  /** En la portada no va una foto que se ve por un plazo. */
  soloFirmes?: boolean;
}
/** Elegir una foto del panel, o subir una, y el encuadre con el que se muestra. */
export function SelectorDeFoto({ rotulo, ayuda, problema, valor, alCambiar, fotos, soloFirmes }: Props) {
  const [abierta, setAbierta] = useState(false);
  const [nuevas, setNuevas] = useState<FotoParaElegir[]>([]);
  const [subiendo, setSubiendo] = useState<string | null>(null);
  const { fotos: enCola, cortada } = useAlmacen(cola);
  const enCamino = enCola.find((f) => f.clave === subiendo);
  const todas = [...nuevas, ...fotos.filter((f) => !nuevas.some((n) => n.id === f.id))];
  const elegida = valor && todas.find((f) => f.id === valor.photoId);
  const vista = elegida?.vistas.find((v) => v.id === valor?.view) ?? elegida?.vistas[0];

  // La que acaba de subir queda elegida apenas está lista.
  const lista = enCamino?.etapa === 'lista' ? enCamino.foto : null;
  useEffect(() => {
    if (!lista || !subiendo) return;
    let sigue = true;
    void insistir(() => accion('foto.ver', { ids: [lista] })).then((r) => {
      if (!sigue || !r.ok || !r.data[0]) return;
      const nueva = paraElegir(r.data[0]);
      setNuevas((n) => [nueva, ...n]);
      alCambiar({ photoId: nueva.id, view: 'completa' });
      setSubiendo(null);
      setAbierta(false);
      quitar(subiendo);
    });
    return () => { sigue = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando termina de subir
  }, [lista]);

  const estado = !valor ? null : !elegida ? 'Esa foto se retiró o ya no existe: elegí otra.' : !elegida.lista ? `Todavía no se puede mostrar. ${elegida.estado}.` : soloFirmes && !elegida.firme ? 'Se muestra por un plazo: acá no se ve hasta que tenga los dos permisos.' : null;
  return (
    <div className="campo">
      <span className="rotulo">{rotulo}</span>
      <div className="foto-elegida">
        {vista ? <img src={vista.src} alt={elegida?.alt ?? ''} loading="lazy" style={{ aspectRatio: `${vista.width} / ${vista.height}` }} /> : valor ? <span className="hueco" /> : null}
        <div className="junto">
          <Boton aria-label={`${valor ? 'Cambiar' : 'Elegir una foto'}: ${rotulo}`} onClick={() => setAbierta(true)}>{valor ? 'Cambiar' : 'Elegir una foto'}</Boton>
          {valor && <button type="button" className="texto-boton" aria-label={`Sacar: ${rotulo}`} onClick={() => alCambiar(null)}>Sacar</button>}
        </div>
      </div>
      {estado && <p className="problema">{estado}</p>}
      {problema && <p className="problema">{problema}</p>}
      {ayuda && <p className="ayuda">{ayuda}</p>}
      {elegida && elegida.vistas.length > 1 && <ElegirVista rotulo="Qué parte se ve" vistas={elegida.vistas} valor={valor?.view ?? 'completa'} alCambiar={(view) => alCambiar({ photoId: elegida.id, view })} />}
      {abierta && (
        <Hoja titulo={rotulo} alCerrar={() => setAbierta(false)}>
          {enCamino && enCamino.etapa !== 'fallo' ? (
            <div className="avance">
              <progress max={1} value={enCamino.foto ? 0.85 : enCamino.avance * 0.8} aria-label="Subiendo la foto" />
              <p role="status">{cortada ? 'Se cortó la conexión. Sigue sola cuando vuelva.' : enCamino.foto ? 'Ya subió. Se está preparando…' : 'Subiendo…'}</p>
              {cortada && <Boton onClick={reintentar}>Reintentar</Boton>}
            </div>
          ) : (
            <>
              {enCamino?.falla && <p className="nota problema" role="alert">{enCamino.falla}</p>}
              <div><ElegirFotos destino={SUELTAS} una alElegir={([clave]) => { if (subiendo) quitar(subiendo); setSubiendo(clave ?? null); }}>Subir una nueva</ElegirFotos></div>
            </>
          )}
          {todas.length > 0 && (
            <ul className="muro elegible">
              {todas.map((f) => (
                <li key={f.id}><button type="button" aria-pressed={f.id === valor?.photoId} onClick={() => { alCambiar({ photoId: f.id, view: 'completa' }); setAbierta(false); }}>
                  <img src={f.thumb!} alt={f.alt ?? 'Foto sin descripción'} loading="lazy" style={{ objectPosition: `${f.focal.x}% ${f.focal.y}%` }} />
                  <span>{f.id === valor?.photoId ? <b>Elegida</b> : f.estado}</span>
                </button></li>
              ))}
            </ul>
          )}
        </Hoja>
      )}
    </div>
  );
}
