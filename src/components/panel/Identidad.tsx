'use client';
import { type FormEvent, useState } from 'react';
import type { Result } from '@/domain/resultado';
import { useEnvio } from '@/lib/panel/envio';
import { Contrasena } from './campos';
import { Boton, Falla } from './piezas';

export interface DatosDeIdentidad { password: string; code: string }
interface Props { boton: string; mientras: string; grave?: boolean; alEnviar: (d: DatosDeIdentidad) => Promise<Result<unknown>>; children?: React.ReactNode }

/** Contraseña y código otra vez, para lo delicado: con el teléfono desbloqueado en otras manos, no alcanza la sesión. */
export function Identidad({ boton, mientras, grave, alEnviar, children }: Props) {
  const { ocupado, falla, enviar } = useEnvio();
  const [intento, setIntento] = useState(0);
  const campo = (n: string) => falla?.fields?.[n] ?? falla?.fields?.[`identity.${n}`];
  async function confirmar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const r = await enviar(() => alEnviar({ password: String(datos.get('password') ?? ''), code: String(datos.get('code') ?? '') }));
    // Un código sirve una sola vez: si falló, hay que escribir el siguiente.
    if (r && !r.ok) setIntento((n) => n + 1);
  }
  const deCampo = campo('password') || campo('code') || Object.keys(falla?.fields ?? {}).length > 0;
  return (
    <form method="post" onSubmit={confirmar}>
      {children}
      <Contrasena rotulo="Tu contraseña" name="password" autoComplete="current-password" enterKeyHint="next" problema={campo('password')} />
      <div className="campo">
        <label htmlFor="codigo-identidad">Código de seis cifras</label>
        <input key={intento} className="entrada codigo" id="codigo-identidad" name="code" inputMode="numeric" autoComplete="one-time-code" enterKeyHint="done" maxLength={20} required aria-invalid={campo('code') ? true : undefined} aria-describedby={campo('code') ? 'codigo-identidad-p' : undefined} />
        {campo('code') && <p className="problema" id="codigo-identidad-p" role="alert">{campo('code')}</p>}
      </div>
      {!deCampo && <Falla falla={falla} />}
      <Boton type="submit" principal={!grave} grave={grave} className={grave ? 'lleno' : undefined} entero ocupado={ocupado} mientras={mientras}>{boton}</Boton>
    </form>
  );
}
