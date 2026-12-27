// La letra altísima. Cada palabra va en una caja que mide exactamente lo que mide la tinta: del alto de la mayúscula y sin el
// aire de los costados. El alto lo pone el contenedor con --h.
import type { CSSProperties } from 'react';
import { apilar, cifra, conTilde, medir, partirTitulo } from '@/lib/letra';

export function Palabra({ texto, como: Etiqueta = 'span', className, oculta = false }: { texto: string; como?: 'span' | 'p' | 'strong'; className?: string; /** Si ya está dicha al lado, en texto común. */ oculta?: boolean }) {
  const m = medir(texto);
  return <Etiqueta className={['alta', 'palabra', className].filter(Boolean).join(' ')} style={{ '--k': cifra(m.k), '--izq': `${cifra(m.izq)}em`, '--sube': cifra(m.sube) } as CSSProperties} aria-hidden={oculta || undefined}>{texto}</Etiqueta>;
}

/** Renglones justificados al mismo ancho: el que tiene menos letras sale más alto. */
export function Pila({ renglones, className }: { renglones: ReadonlyArray<{ texto: string; clase?: string }>; className?: string }) {
  const { proporcion, renglones: medidas } = apilar(renglones.map((r) => r.texto));
  return (
    <p className={['pila', className].filter(Boolean).join(' ')} style={{ '--r': cifra(proporcion) } as CSSProperties}>
      {renglones.map((r, i) => [<span key={i} className={['alta', 'renglon', r.clase].filter(Boolean).join(' ')} style={{ '--k': medidas[i]!.k, '--izq': `${medidas[i]!.izq}em`, '--aire': medidas[i]!.aire } as CSSProperties}>{r.texto}</span>, ' '])}
    </p>
  );
}

/** Un título de página: su palabra importante en grande y el resto en chico. Si no hay una, va entero en letra alta. */
export function Titulo({ texto, nivel: Nivel = 'h1', id, className }: { texto: string; nivel?: 'h1' | 'h2'; id?: string; className?: string }) {
  const p = partirTitulo(texto);
  const clase = (...c: Array<string | false | undefined>) => ['titulo', ...c, className].filter(Boolean).join(' ');
  // Six Caps no tiene un signo de pregunta de apertura que se pueda leer.
  if (/[¿]/.test(texto)) return <Nivel id={id} className={clase('titulo-llano')}>{texto}</Nivel>;
  if (!p) return <Nivel id={id} className={clase('titulo-largo', 'alta', conTilde(texto))}>{texto}</Nivel>;
  return (
    <Nivel id={id} className={clase('titulo-palabra', p.antes ? 'con-antes' : p.despues && 'con-despues')} style={{ '--k': cifra(medir(p.grande).k), '--sube': cifra(medir(p.grande).sube) } as CSSProperties}>
      {p.antes && <><span className="titulo-chico">{p.antes}</span>{' '}</>}<Palabra texto={p.grande} />{p.despues && <>{' '}<span className="titulo-chico">{p.despues}</span></>}
    </Nivel>
  );
}
