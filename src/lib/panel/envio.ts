'use client';
import { useRef, useState } from 'react';
import type { Failure, Result } from '@/domain/resultado';

/** Un envío con respuesta: evita el doble toque, avisa que está en curso y guarda qué falló. */
export function useEnvio() {
  const [ocupado, setOcupado] = useState(false);
  const [falla, setFalla] = useState<Failure | null>(null);
  const enCurso = useRef(false);
  async function enviar<T>(pedido: () => Promise<Result<T>>): Promise<Result<T> | null> {
    if (enCurso.current) return null;
    enCurso.current = true;
    setOcupado(true);
    setFalla(null);
    const r = await pedido();
    enCurso.current = false;
    setOcupado(false);
    if (!r.ok) setFalla(r);
    return r;
  }
  return { ocupado, falla, enviar, mostrarFalla: setFalla };
}
