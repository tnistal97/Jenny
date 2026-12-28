'use client';
// Los campos del panel. Cada uno trae su rótulo, su ayuda y su error enlazados, para que el lector de pantalla
// los lea juntos. La letra nunca baja de 16 px: con menos, el iPhone agranda la pantalla al tocar.
import { type ComponentProps, type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react';

interface Comun { rotulo: string; ayuda?: ReactNode; problema?: string }
type Nativo<E extends 'input' | 'textarea' | 'select'> = Omit<ComponentProps<E>, 'value' | 'onChange' | 'id' | 'children'>;

function useCampo(ayuda: ReactNode, problema: string | undefined, extra?: string) {
  const id = useId();
  const describe = [ayuda && `${id}-a`, problema && `${id}-p`, extra].filter(Boolean).join(' ');
  return { id, aria: { id, 'aria-invalid': problema ? true : undefined, 'aria-describedby': describe || undefined } as const };
}
function Envoltura({ id, rotulo, ayuda, problema, cuenta, children }: Comun & { id: string; cuenta?: ReactNode; children: ReactNode }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {children}
      {problema && <p className="problema" id={`${id}-p`}>{problema}</p>}
      {ayuda && <p className="ayuda" id={`${id}-a`}>{ayuda}</p>}
      {cuenta}
    </div>
  );
}
/** Aparece recién cuando falta poco para el máximo. */
function Cuenta({ largo, max }: { largo: number; max?: number }) {
  if (!max || largo < max * 0.8) return null;
  return <p className={`cuenta${largo > max ? ' pasado' : ''}`}>{largo > max ? `Te pasaste por ${largo - max} letras.` : `${largo} de ${max} letras`}</p>;
}

type TextoProps = Comun & Nativo<'input'> & { valor: string; alCambiar: (v: string) => void; /** Largo máximo. */ letras?: number; prefijo?: string };
export function Texto({ rotulo, ayuda, problema, valor, alCambiar, letras, prefijo, ...resto }: TextoProps) {
  const { id, aria } = useCampo(ayuda, problema);
  const entrada = <input className="entrada" type="text" {...resto} {...aria} value={valor} onChange={(e) => alCambiar(e.target.value)} />;
  return (
    <Envoltura {...{ id, rotulo, ayuda, problema }} cuenta={<Cuenta largo={valor.trim().length} max={letras} />}>
      {prefijo ? <div className="con-prefijo"><span aria-hidden="true">{prefijo}</span>{entrada}</div> : entrada}
    </Envoltura>
  );
}

/** Crece con lo que se escribe. `unRenglon`: una frase larga que no lleva saltos, pero que tiene que verse entera. */
export function Area({ rotulo, ayuda, problema, valor, alCambiar, letras, unRenglon, rows = unRenglon ? 1 : undefined, ...resto }: Comun & Nativo<'textarea'> & { valor: string; alCambiar: (v: string) => void; letras?: number; unRenglon?: boolean }) {
  const { id, aria } = useCampo(ayuda, problema);
  const caja = useRef<HTMLTextAreaElement>(null);
  // Los iPhone que todavía no saben agrandar el campo solos.
  useLayoutEffect(() => {
    const t = caja.current;
    if (!t || CSS.supports('field-sizing', 'content')) return;
    t.style.height = 'auto';
    t.style.height = `${t.scrollHeight + 2}px`;
  }, [valor]);
  return (
    <Envoltura {...{ id, rotulo, ayuda, problema }} cuenta={<Cuenta largo={valor.trim().length} max={letras} />}>
      <textarea ref={caja} className="entrada" rows={rows} {...resto} {...aria} value={valor} onChange={(e) => alCambiar(unRenglon ? e.target.value.replace(/\s*\n\s*/g, ' ') : e.target.value)} />
    </Envoltura>
  );
}

export function Elegir({ rotulo, ayuda, problema, valor, alCambiar, opciones, ...resto }: Comun & Nativo<'select'> & { valor: string; alCambiar: (v: string) => void; opciones: ReadonlyArray<readonly [valor: string, texto: string]> }) {
  const { id, aria } = useCampo(ayuda, problema);
  return (
    <Envoltura {...{ id, rotulo, ayuda, problema }}>
      <select className="entrada" {...resto} {...aria} value={valor} onChange={(e) => alCambiar(e.target.value)}>
        {opciones.map(([v, texto]) => <option key={v} value={v}>{texto}</option>)}
      </select>
    </Envoltura>
  );
}

/** Contraseña con «Mostrar»: escribir doce caracteres a ciegas con el pulgar es pedir errores. */
export function Contrasena({ rotulo, ayuda, problema, ...resto }: Comun & Nativo<'input'>) {
  const { id, aria } = useCampo(ayuda, problema);
  const [visible, setVisible] = useState(false);
  return (
    <Envoltura {...{ id, rotulo, ayuda, problema }}>
      <div className="con-boton">
        <input className="entrada" autoCapitalize="none" autoCorrect="off" spellCheck={false} required {...resto} {...aria} type={visible ? 'text' : 'password'} />
        <button type="button" className="boton" aria-pressed={visible} aria-label={`Mostrar ${rotulo.toLowerCase()}`} onClick={() => setVisible((v) => !v)}>{visible ? 'Ocultar' : 'Mostrar'}</button>
      </div>
    </Envoltura>
  );
}

/** Varias a la vez, como fichas. */
export function Fichas<T extends string>({ rotulo, ayuda, problema, valores, alCambiar, opciones, max }: Comun & { valores: readonly T[]; alCambiar: (v: T[]) => void; opciones: ReadonlyArray<readonly [valor: T, texto: string]>; max?: number }) {
  const { id, aria } = useCampo(ayuda, problema);
  return (
    <fieldset className="campo" aria-describedby={aria['aria-describedby']}>
      <legend>{rotulo}</legend>
      <div className="fichas">
        {opciones.map(([v, texto]) => (
          <label key={v} className="ficha">
            <input type="checkbox" checked={valores.includes(v)} disabled={!valores.includes(v) && max !== undefined && valores.length >= max}
              onChange={(e) => alCambiar(opciones.map(([x]) => x).filter((x) => (x === v ? e.target.checked : valores.includes(x))))} />
            {texto}
          </label>
        ))}
      </div>
      {problema && <p className="problema" id={`${id}-p`}>{problema}</p>}
      {ayuda && <p className="ayuda" id={`${id}-a`}>{ayuda}</p>}
    </fieldset>
  );
}

/** Una sola entre varias, en fichas: para elegir rápido cuando no hace falta explicar cada una. */
export function Una<T extends string>({ rotulo, ayuda, problema, valor, alCambiar, opciones }: Comun & { valor: T | null; alCambiar: (v: T) => void; opciones: ReadonlyArray<readonly [valor: T, texto: string]> }) {
  const { id, aria } = useCampo(ayuda, problema);
  return (
    <fieldset className="campo" aria-describedby={aria['aria-describedby']}>
      <legend>{rotulo}</legend>
      <div className="fichas">
        {opciones.map(([v, texto]) => (
          <label key={v} className="ficha"><input type="radio" name={id} checked={valor === v} onChange={() => alCambiar(v)} />{texto}</label>
        ))}
      </div>
      {problema && <p className="problema" id={`${id}-p`}>{problema}</p>}
      {ayuda && <p className="ayuda" id={`${id}-a`}>{ayuda}</p>}
    </fieldset>
  );
}

/** Una sola entre varias, con lugar para explicar cada una. */
export function Opciones<T extends string>({ rotulo, ayuda, problema, valor, alCambiar, opciones }: Comun & { valor: T | null; alCambiar: (v: T) => void; opciones: ReadonlyArray<readonly [valor: T, texto: string, detalle?: string]> }) {
  const { id, aria } = useCampo(ayuda, problema);
  return (
    <fieldset className="campo" aria-describedby={aria['aria-describedby']}>
      <legend>{rotulo}</legend>
      <div className="opciones">
        {opciones.map(([v, texto, detalle]) => (
          <label key={v} className="opcion">
            <input type="radio" name={id} checked={valor === v} aria-labelledby={`${id}-${v}`} aria-describedby={detalle ? `${id}-${v}-d` : undefined} onChange={() => alCambiar(v)} />
            <span id={`${id}-${v}`}>{texto}</span>
            {detalle && <small id={`${id}-${v}-d`}>{detalle}</small>}
          </label>
        ))}
      </div>
      {problema && <p className="problema" id={`${id}-p`}>{problema}</p>}
      {ayuda && <p className="ayuda" id={`${id}-a`}>{ayuda}</p>}
    </fieldset>
  );
}

export function Interruptor({ rotulo, ayuda, valor, alCambiar, disabled }: { rotulo: string; ayuda?: ReactNode; valor: boolean; alCambiar: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <label className="interruptor">
      <span id={`${id}-t`}>{rotulo}</span>
      <input type="checkbox" role="switch" checked={valor} disabled={disabled} aria-labelledby={`${id}-t`} aria-describedby={ayuda ? id : undefined} onChange={(e) => alCambiar(e.target.checked)} />
      {ayuda && <small id={id}>{ayuda}</small>}
    </label>
  );
}
