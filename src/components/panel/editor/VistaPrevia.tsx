'use client';
import { useEffect, useState } from 'react';
import { Hoja } from '../Hoja';

const entrar = (ruta: string) => `/api/panel/vista-previa/?ruta=${encodeURIComponent(ruta)}`;

/**
 * El sitio con los borradores, adentro del panel. Va en un marco y no en otra pestaña: con el panel agregado a la
 * pantalla de inicio, el iPhone abre lo demás en un navegador aparte que no tiene la sesión.
 */
export function VistaPrevia({ ruta, alCerrar }: { ruta: string; alCerrar: () => void }) {
  const [ancho, setAncho] = useState<'celular' | 'computadora'>('celular');
  // Al cerrar se apaga: si no, ella seguiría viendo los borradores al entrar a su sitio.
  useEffect(() => () => { void fetch('/api/panel/vista-previa/?salir=1&ruta=/', { redirect: 'manual', cache: 'no-store' }).catch(() => {}); }, []);
  return (
    <Hoja titulo="Así queda" completa alCerrar={alCerrar}
      arriba={<button type="button" className="texto-boton solo-ancho" onClick={() => setAncho((a) => (a === 'celular' ? 'computadora' : 'celular'))}>{ancho === 'celular' ? 'Ver como en la computadora' : 'Ver como en el celular'}</button>}>
      <iframe className="vista-previa" data-ancho={ancho} src={entrar(ruta)} title="Vista previa del sitio, con los cambios sin publicar" />
    </Hoja>
  );
}
