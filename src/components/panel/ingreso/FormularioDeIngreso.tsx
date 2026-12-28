'use client';
import type { FormEvent } from 'react';
import { cargar, ingresar } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { Contrasena } from '../campos';
import { Boton, Falla } from '../piezas';

export function FormularioDeIngreso() {
  const { ocupado, falla, enviar } = useEnvio();
  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const r = await enviar(() => ingresar('contrasena', { email: String(datos.get('email') ?? ''), password: String(datos.get('password') ?? '') }));
    if (r?.ok) cargar(r.data.secondFactor ? '/panel/ingresar/codigo/' : '/panel/');
  }
  return (
    <form method="post" onSubmit={entrar}>
      <div className="campo">
        <label htmlFor="email">Email</label>
        <input className="entrada" id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" required />
      </div>
      <Contrasena rotulo="Contraseña" name="password" autoComplete="current-password" enterKeyHint="go" />
      <Falla falla={falla} />
      <Boton type="submit" principal entero ocupado={ocupado} mientras="Entrando…">Entrar</Boton>
    </form>
  );
}
