'use client';
import { type FormEvent, useState } from 'react';
import { accion, cargar } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { Boton, copiar, Falla } from '../piezas';
import { CodigosDeRecuperacion } from './CodigosDeRecuperacion';

export function ActivarCodigo({ email }: { email: string }) {
  const [clave, setClave] = useState<{ secret: string; uri: string } | null>(null);
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [copiada, setCopiada] = useState('');
  const [guardados, setGuardados] = useState(false);
  const [aviso, setAviso] = useState(false);
  const { ocupado, falla, enviar } = useEnvio();

  if (codigos) {
    return (
      <>
        <div className="grupo">
          <h1>Guardá estos ocho códigos</h1>
          <p className="parrafo">Si perdés el teléfono, cada uno te deja entrar una vez. No los vas a volver a ver.</p>
        </div>
        <CodigosDeRecuperacion codigos={codigos} />
        <label className="opcion casilla">
          <input type="checkbox" checked={guardados} onChange={(e) => { setGuardados(e.target.checked); setAviso(false); }} />
          <span>Ya los guardé</span>
        </label>
        <div role="alert">{aviso && <p className="falta">Primero guardalos y marcá la casilla.</p>}</div>
        <Boton principal entero onClick={() => { if (guardados) cargar('/panel/'); else setAviso(true); }}>Entrar al panel</Boton>
      </>
    );
  }

  if (!clave) {
    return (
      <>
        <div className="grupo">
          <h1>Un código, además de la contraseña</h1>
          <p className="parrafo">Tu iPhone va a mostrar un código de seis cifras que cambia cada 30 segundos. Así, aunque alguien sepa tu contraseña, no puede entrar.</p>
          <p className="parrafo suave">Se activa una sola vez y lleva un minuto. Hacelo desde el teléfono que usás todos los días.</p>
        </div>
        <Falla falla={falla} />
        <Boton principal entero ocupado={ocupado} onClick={async () => { const r = await enviar(() => accion('acceso.codigo.empezar', {})); if (r?.ok) setClave(r.data); else if (r?.code === 'ya_activo') cargar('/panel/'); }}>Empezar</Boton>
      </>
    );
  }

  async function probar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const r = await enviar(() => accion('acceso.codigo.confirmar', { code: String(new FormData(formulario).get('code') ?? '') }));
    if (r?.ok) setCodigos(r.data.recoveryCodes); else formulario.querySelector('input')?.select();
  }
  return (
    <>
      <h1>Guardalo en Contraseñas</h1>
      <ol className="pasos">
        <li>
          <p>Abrí Contraseñas y elegí la cuenta <b>{email}</b>. Si no aparece, creala ahí mismo.</p>
          <a className="boton principal entero" href={clave.uri}>Abrir Contraseñas</a>
          <details>
            <summary>¿No se abre? Cargala a mano</summary>
            <p>En Contraseñas, entrá a la cuenta, tocá «Configurar código» y pegá esta clave:</p>
            <p className="copiable">{clave.secret.match(/.{1,4}/g)?.join(' ')}</p>
            <div className="junto">
              <Boton onClick={async () => setCopiada((await copiar(clave.secret)) ? 'Clave copiada.' : 'No se pudo copiar. Seleccionala con el dedo.')}>Copiar la clave</Boton>
              <span role="status" className="chico suave">{copiada}</span>
            </div>
          </details>
        </li>
        <li>
          <form method="post" onSubmit={probar}>
            <div className="campo">
              <label htmlFor="code">Escribí el código que muestra ahora</label>
              <input className="entrada codigo" id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" enterKeyHint="go" maxLength={7} required aria-describedby={falla ? 'code-p' : undefined} />
            </div>
            <div id="code-p"><Falla falla={falla} /></div>
            <Boton type="submit" entero ocupado={ocupado} mientras="Comprobando…">Comprobar</Boton>
          </form>
        </li>
      </ol>
    </>
  );
}
