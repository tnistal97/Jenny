'use client';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { avisar } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { agregar, TIPOS_DE_FOTO } from '@/lib/panel/subidas';

/** Tope de fotos por trabajo (src/domain/contenido.ts). */
export const MAXIMO_DE_FOTOS = 30;

interface Props {
  className?: string;
  children: ReactNode;
  /** Adónde van. Sin destino, se crea un trabajo nuevo y se abre. */
  destino?: string;
  /** Cuántas entran todavía. */
  lugar?: number;
  alElegir?: (claves: string[]) => void;
  una?: boolean;
}
/** Un botón que abre la Fototeca. Es un campo de archivo de verdad: anda con teclado y con lector de pantalla. */
export function ElegirFotos({ className = 'boton archivo', children, destino, lugar = MAXIMO_DE_FOTOS, alElegir, una }: Props) {
  const router = useRouter();
  const [creando, setCreando] = useState(false);

  async function elegir(fotos: File[]) {
    if (fotos.length === 0) return;
    const entran = fotos.slice(0, lugar);
    if (entran.length < fotos.length) avisar(lugar <= 0 ? `Un trabajo lleva hasta ${MAXIMO_DE_FOTOS} fotos.` : `Sumamos ${entran.length}: un trabajo lleva hasta ${MAXIMO_DE_FOTOS} fotos.`);
    if (destino) { const claves = agregar(destino, entran); alElegir?.(claves); return; }
    setCreando(true);
    const r = await accion('documento.crear', { kind: 'proyecto', key: 'trabajo', draft: {} });
    setCreando(false);
    if (!r.ok) { avisar(r.message, { boton: { texto: 'Reintentar', hacer: () => void elegir(fotos) } }); return; }
    agregar(r.data.id, entran);
    router.push(`/panel/trabajos/${r.data.id}/`);
  }
  // Se vacía después de leer: si no, elegir otra vez la misma foto no haría nada.
  const leer = (campo: HTMLInputElement) => { const fotos = [...(campo.files ?? [])]; campo.value = ''; void elegir(fotos); };
  // Con poca señal, el botón se ve antes de que la pantalla termine de cargar. Si ya eligió, no se pierde.
  const campo = useRef<HTMLInputElement>(null);
  const alLlegar = useRef(leer);
  useEffect(() => { if (campo.current?.files?.length) alLlegar.current(campo.current); }, []);
  return (
    <label className={className} aria-busy={creando || undefined}>
      {children}
      <input ref={campo} type="file" accept={TIPOS_DE_FOTO} multiple={!una} disabled={creando} onChange={(e) => leer(e.target)} />
    </label>
  );
}
