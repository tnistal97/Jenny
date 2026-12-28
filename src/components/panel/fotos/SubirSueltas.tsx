'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useAlmacen } from '@/lib/panel/almacen';
import { cola, olvidarListas, quitar, reintentar, resumen, SUELTAS, volverAIntentar } from '@/lib/panel/subidas';
import { Boton } from '../piezas';
import { ElegirFotos } from './ElegirFotos';

/** Fotos que todavía no son de ningún trabajo: un retrato, la tapa de una página. */
export function SubirSueltas({ principal }: { principal?: boolean }) {
  const router = useRouter();
  const { fotos, cortada } = useAlmacen(cola);
  const mias = fotos.filter((f) => f.destino === SUELTAS);
  const r = resumen(mias);
  const fallaron = mias.filter((f) => f.etapa === 'fallo');
  const listasAntes = useRef(0);
  useEffect(() => {
    if (r.listas > listasAntes.current) router.refresh();
    listasAntes.current = r.listas;
    if (r.total > 0 && !r.enCurso) { olvidarListas(SUELTAS); listasAntes.current = 0; }
  }, [r.listas, r.total, r.enCurso, router]);
  return (
    <div className="grupo sueltas">
      {r.enCurso && (
        <div className="avance">
          <progress max={1} value={r.avance} aria-label="Fotos que ya subieron" />
          <div className="extremos">
            <p role="status">{cortada ? <><b>Se cortó la conexión.</b> Van {r.subidas} de {r.total}. Sigue sola cuando vuelva.</> : <b className="cifra">{r.subidas < r.total ? `Subieron ${r.subidas} de ${r.total}` : 'Preparándose…'}</b>}</p>
            {cortada && <Boton onClick={reintentar}>Reintentar</Boton>}
          </div>
        </div>
      )}
      {fallaron.map((f) => (
        <div key={f.clave} className="nota problema" role="alert">
          <p><b>{f.nombre}</b>: {f.falla}</p>
          <div className="junto">{f.reintentable && <Boton onClick={() => volverAIntentar(f.clave)}>Reintentar</Boton>}<button type="button" className="texto-boton" onClick={() => quitar(f.clave)}>Entendido</button></div>
        </div>
      ))}
      <div><ElegirFotos destino={SUELTAS} className={`boton archivo${principal ? ' principal' : ''}`}>Subir fotos</ElegirFotos></div>
    </div>
  );
}
