'use client';
import { useAlmacen } from '@/lib/panel/almacen';
import { avisar } from '@/lib/panel/avisos';
import { cargar, ingresar } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { borrarRespaldos } from '@/lib/panel/guardador';
import { cola, resumen, vaciarCola } from '@/lib/panel/subidas';
import { Boton } from '../piezas';

/** Cierra la sesión y no deja nada escrito ni ninguna foto en este teléfono. */
export function Salir() {
  const { ocupado, enviar } = useEnvio();
  const subiendo = resumen(useAlmacen(cola).fotos).enCurso;
  return (
    <Boton ocupado={ocupado} mientras="Saliendo…" onClick={async () => {
      if (subiendo) { avisar('Todavía hay fotos subiendo. Esperá a que terminen para salir.'); return; }
      const r = await enviar(() => ingresar('salir', {}));
      if (!r?.ok) { if (r) avisar(r.message); return; }
      borrarRespaldos();
      await vaciarCola();
      cargar('/panel/ingresar/');
    }}>Salir</Boton>
  );
}
