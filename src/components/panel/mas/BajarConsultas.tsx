'use client';
import { useState } from 'react';
import { avisar } from '@/lib/panel/avisos';
import { accion, cargar } from '@/lib/panel/cliente';
import { Hoja } from '../Hoja';
import { Identidad } from '../Identidad';
import { Boton } from '../piezas';

export function BajarConsultas() {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Boton onClick={() => setAbierta(true)}>Bajar las consultas</Boton>
      {abierta && (
        <Hoja titulo="Bajar las consultas" alCerrar={() => setAbierta(false)}>
          <Identidad boton="Bajar la planilla" mientras="Preparando…" alEnviar={async (d) => {
            const r = await accion('copia.consultas', d);
            if (r.ok) { setAbierta(false); avisar('Se está bajando la planilla.'); cargar(`/api/panel/descarga/?que=consultas&permiso=${encodeURIComponent(r.data.pass)}`); }
            return r;
          }}>
            <p>Es una planilla con nombres, teléfonos y mensajes. Guardala en un lugar solo tuyo y borrala cuando no la uses.</p>
          </Identidad>
        </Hoja>
      )}
    </>
  );
}
