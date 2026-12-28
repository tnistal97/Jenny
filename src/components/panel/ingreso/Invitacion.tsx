'use client';
import { type FormEvent, useEffect, useState } from 'react';
import type { Failure } from '@/domain/resultado';
import { cargar, esPasajero, ingresar } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { Contrasena } from '../campos';
import { Boton, Falla } from '../piezas';

// La clave viaja después de «#»: el navegador no la manda al servidor. Se saca de la dirección apenas se lee,
// para que no quede en el historial ni en una captura de pantalla. Vive solo en la memoria de esta pestaña.
let clave: string | null = null;
function tomarClave(): string | null {
  const deLaDireccion = location.hash.slice(1);
  if (deLaDireccion) {
    clave = deLaDireccion;
    history.replaceState(null, '', location.pathname);
  }
  return clave;
}
const SIN_CLAVE: Failure = { ok: false, code: 'sin_clave', message: 'Para elegir tu contraseña, abrí el enlace que te mandaron. Vale 72 horas y se usa una sola vez.' };

export function Invitacion() {
  const [persona, setPersona] = useState<{ name: string; email: string } | null>(null);
  const [mala, setMala] = useState<Failure | null>(null);
  const [intento, setIntento] = useState(0);
  const { ocupado, falla, enviar } = useEnvio();

  useEffect(() => {
    let sigue = true;
    const token = tomarClave();
    void (token ? ingresar('invitacion.ver', { token }) : Promise.resolve(SIN_CLAVE)).then((r) => {
      if (!sigue) return;
      if (r.ok) setPersona(r.data); else setMala(r);
    });
    return () => { sigue = false; };
  }, [intento]);

  // Se vuelve a preguntar sin recargar: la clave ya no está en la dirección.
  if (mala && esPasajero(mala)) return <><h1>No pudimos abrir tu invitación</h1><p className="parrafo" role="alert">Se cortó la conexión. El enlace sigue sirviendo.</p><Boton principal entero onClick={() => { setMala(null); setIntento((n) => n + 1); }}>Reintentar</Boton></>;
  if (mala) return <><h1>Este enlace no sirve</h1><p className="parrafo" role="alert">{mala.message}</p></>;
  if (!persona) return <><h1>Tu invitación</h1><p className="suave" role="status">Comprobando el enlace…</p></>;

  async function elegir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password') ?? '');
    const r = await enviar(() => ingresar('invitacion.usar', { token: clave ?? '', password }));
    if (r?.ok) cargar(r.data.secondFactor ? '/panel/ingresar/codigo/' : '/panel/ingresar/activar/');
  }
  return (
    <>
      <div className="grupo">
        <h1>Hola, {persona.name}</h1>
        <p className="parrafo">Elegí la contraseña de tu panel. Una frase de tres o cuatro palabras es fácil de recordar y difícil de adivinar.</p>
      </div>
      <form method="post" onSubmit={elegir}>
        <div className="campo">
          <label htmlFor="email">Tu email</label>
          <input className="entrada" id="email" name="email" type="email" autoComplete="username" value={persona.email} readOnly />
        </div>
        <Contrasena rotulo="Contraseña nueva" name="password" autoComplete="new-password" enterKeyHint="go" minLength={12} {...{ passwordrules: 'minlength: 12; maxlength: 200;' }}
          ayuda="Al menos 12 caracteres. No uses tu nombre ni el del sitio." problema={falla?.fields?.password} />
        {!falla?.fields?.password && <Falla falla={falla} />}
        <Boton type="submit" principal entero ocupado={ocupado} mientras="Guardando…">Guardar y seguir</Boton>
      </form>
    </>
  );
}
