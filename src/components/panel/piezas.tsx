'use client';
import type { ComponentProps, ReactNode } from 'react';
import type { Failure } from '@/domain/resultado';

type BotonProps = ComponentProps<'button'> & { ocupado?: boolean; mientras?: string; principal?: boolean; grave?: boolean; entero?: boolean };
/** Mientras espera no se apaga: queda anunciado como ocupado y no pierde el foco. */
export function Boton({ ocupado, mientras, principal, grave, entero, className, children, onClick, type = 'button', ...resto }: BotonProps) {
  const clases = ['boton', principal && 'principal', grave && 'grave', entero && 'entero', className].filter(Boolean).join(' ');
  return (
    <button {...resto} type={type} className={clases} aria-busy={ocupado || undefined} aria-disabled={ocupado || undefined}
      onClick={(e) => { if (ocupado) { e.preventDefault(); return; } onClick?.(e); }}>
      {ocupado ? (mientras ?? 'Un momento…') : children}
    </button>
  );
}

/** Qué pasó y cómo seguir. Si el error es de un campo, el campo ya lo dice al lado. */
export function Falla({ falla, children }: { falla: Failure | null; children?: ReactNode }) {
  return <div role="alert">{falla && <div className="nota problema"><p>{falla.message}</p>{children}</div>}</div>;
}

export async function copiar(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
}
