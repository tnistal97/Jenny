'use client';
import { useEffect } from 'react';
import { Pantalla } from '@/components/panel/Pantalla';
import { Boton } from '@/components/panel/piezas';

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <Pantalla titulo="No se pudo abrir esta pantalla">
      <div className="vacio">
        <p role="alert">Puede ser la conexión o algo nuestro. Lo que ya estaba guardado sigue guardado.</p>
        <Boton principal onClick={() => retry()}>Probar de nuevo</Boton>
      </div>
    </Pantalla>
  );
}
