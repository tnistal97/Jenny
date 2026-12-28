'use client';
import type { EstadoGuardado, Guardado as Foto } from '@/lib/panel/guardador';
import { momento } from '@/lib/panel/palabras';
import { Boton } from '../piezas';

const TEXTO: Record<EstadoGuardado, string> = {
  al_dia: '', pendiente: '', guardando: 'Guardando…', guardado: 'Guardado', sin_conexion: 'Sin conexión: se guarda cuando vuelva', mal: 'Sin guardar: revisá lo marcado', conflicto: 'Sin guardar',
};
export function Guardado({ estado }: { estado: EstadoGuardado }) {
  return <span className={`guardado${estado === 'mal' || estado === 'conflicto' ? ' mal' : ''}`} role="status">{TEXTO[estado]}</span>;
}

const DE_PEOR_A_MEJOR: EstadoGuardado[] = ['conflicto', 'mal', 'sin_conexion', 'guardando', 'pendiente', 'guardado', 'al_dia'];
/** Una pantalla que guarda dos cosas muestra la que está más lejos de estar lista. */
export const elPeor = (a: EstadoGuardado, b: EstadoGuardado) => DE_PEOR_A_MEJOR.find((e) => e === a || e === b)!;

/** Quedó algo escrito en el celular que no llegó a guardarse. */
export function Recuperable<T>({ foto, recuperar, olvidar }: { foto: Foto<T>; recuperar: () => void; olvidar: () => void }) {
  if (!foto.recuperable) return null;
  return (
    <div className="nota" role="status">
      <p>Quedó algo sin guardar en este celular, de {momento(foto.recuperable.hora)}. ¿Lo recuperamos?</p>
      <div className="junto"><Boton onClick={recuperar}>Recuperarlo</Boton><button type="button" className="texto-boton" onClick={olvidar}>Descartarlo</button></div>
    </div>
  );
}
