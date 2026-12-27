'use client';
import { useState } from 'react';
import type { Project } from '@/domain/contenido';
import { avisar } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { Area, Interruptor, Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Boton, Falla } from '../piezas';

type Seo = Project['seo'];
/** Cómo se ve en Google. Se puede dejar vacío: el sitio arma el título y la descripción. */
export function Buscadores({ seo, alCambiar, propuesta, ayudaDeIndex, campos }: { seo: Seo; alCambiar: (s: Seo) => void; propuesta?: { title: string; description: string }; ayudaDeIndex?: string; campos: Record<string, string> }) {
  return (
    <>
      <Interruptor rotulo="Que aparezca en Google" valor={seo.index} alCambiar={(index) => alCambiar({ ...seo, index })} ayuda={ayudaDeIndex} />
      <Area unRenglon rotulo="Título en Google" valor={seo.title} letras={70} alCambiar={(title) => alCambiar({ ...seo, title })} placeholder={propuesta?.title} problema={campos['seo.title']} />
      <Area unRenglon rows={2} rotulo="Descripción en Google" valor={seo.description} letras={170} alCambiar={(description) => alCambiar({ ...seo, description })} placeholder={propuesta?.description} problema={campos['seo.description']} ayuda="Las dos líneas que se leen debajo del título en los resultados." />
    </>
  );
}

/** La dirección de la página. Cambiarla no rompe los enlaces que ya andan dando vueltas. */
export function Direccion({ id, base, clave, publicado, alCambiar }: { id: string; base: string; clave: string; publicado: boolean; alCambiar: (clave: string) => void }) {
  const [abierta, setAbierta] = useState(false);
  const [nueva, setNueva] = useState(clave);
  const { ocupado, falla, enviar } = useEnvio();
  return (
    <div className="campo">
      <span className="rotulo">Dirección de la página</span>
      <p className="copiable chico">{base}{clave}/</p>
      <div><button type="button" className="texto-boton" onClick={() => { setNueva(clave); setAbierta(true); }}>Cambiar la dirección</button></div>
      {abierta && (
        <Hoja titulo="Cambiar la dirección" alCerrar={() => setAbierta(false)}>
          <form onSubmit={async (e) => {
            e.preventDefault();
            const r = await enviar(() => accion('documento.direccion', { id, key: nueva }));
            if (r?.ok) { alCambiar(r.data.key); setAbierta(false); avisar('Dirección cambiada.'); }
          }}>
            <Texto rotulo="Nueva dirección" valor={nueva} alCambiar={setNueva} autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done" ayuda={publicado ? 'Quien tenga la dirección anterior llega igual: lleva sola a la nueva.' : 'Con palabras sueltas alcanza: el panel les pone los guiones.'} />
            <Falla falla={falla} />
            <Boton type="submit" principal entero ocupado={ocupado}>Cambiar</Boton>
          </form>
        </Hoja>
      )}
    </div>
  );
}
