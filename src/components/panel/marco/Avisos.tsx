'use client';
import Link from 'next/link';
import { useAlmacen } from '@/lib/panel/almacen';
import { avisoVisible, cerrarAviso, pausarAviso, seguirAviso } from '@/lib/panel/avisos';

export function Avisos() {
  const aviso = useAlmacen(avisoVisible);
  return (
    <div className="avisos" role="status" onPointerEnter={pausarAviso} onPointerLeave={seguirAviso} onFocus={pausarAviso} onBlur={seguirAviso}>
      {aviso && (
        <div className="aviso" key={aviso.id}>
          <span>{aviso.texto}</span>
          {aviso.boton && <button type="button" onClick={() => { cerrarAviso(); aviso.boton!.hacer(); }}>{aviso.boton.texto}</button>}
          {aviso.enlace && (aviso.enlace.ruta.startsWith('/panel/')
            ? <Link href={aviso.enlace.ruta} onClick={cerrarAviso}>{aviso.enlace.texto}</Link>
            : <a href={aviso.enlace.ruta} target="_blank" rel="noopener">{aviso.enlace.texto}</a>)}
        </div>
      )}
    </div>
  );
}
