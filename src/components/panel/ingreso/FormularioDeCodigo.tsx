'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { entrarAlPanel, ingresar } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { plural } from '@/lib/panel/palabras';
import { Boton, Falla } from '../piezas';

export function FormularioDeCodigo() {
  const [recuperacion, setRecuperacion] = useState(false);
  const [quedan, setQuedan] = useState<number | null>(null);
  const { ocupado, falla, enviar, mostrarFalla } = useEnvio();

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const r = await enviar(() => ingresar('codigo', { code: String(new FormData(formulario).get('code') ?? '') }));
    if (!r) return;
    if (!r.ok) { formulario.querySelector('input')?.select(); return; }
    if (r.data.usedRecoveryCode) setQuedan(r.data.recoveryLeft); else entrarAlPanel();
  }

  if (quedan !== null) {
    return (
      <div className="grupo" role="status">
        <p>Entraste con un código de recuperación. {quedan === 0 ? 'Era el último.' : `Ese ya no sirve: ${quedan === 1 ? 'te queda' : 'te quedan'} ${plural(quedan, 'código', 'códigos')}.`}</p>
        <p className="suave">Si cambiaste de teléfono, pedile a quien mantiene el sitio que te vuelva a activar el código. Si solo te quedan pocos, generá otros en Más, Seguridad.</p>
        <Boton principal entero onClick={entrarAlPanel}>Seguir al panel</Boton>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={entrar}>
      {recuperacion ? (
        <div className="campo">
          <label htmlFor="recuperacion">Código de recuperación</label>
          <input key="recuperacion" className="entrada" id="recuperacion" name="code" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" maxLength={20} required autoFocus aria-describedby="recuperacion-a" />
          <p className="ayuda" id="recuperacion-a">Es uno de los ocho que guardaste al activar el código: diez letras y números. Cada uno sirve una sola vez.</p>
        </div>
      ) : (
        <div className="campo">
          <label htmlFor="code">Código de seis cifras</label>
          <input key="codigo" className="entrada codigo" id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" enterKeyHint="go" maxLength={7} required autoFocus aria-describedby="code-a"
            // Con las seis cifras ya está: no hace falta otro toque.
            onChange={(e) => { if (/^\d{6}$/.test(e.target.value.replace(/\s/g, ''))) e.target.form?.requestSubmit(); }} />
          <p className="ayuda" id="code-a">Está en Contraseñas, en la cuenta de Jenny Rojas. El iPhone suele ofrecerlo arriba del teclado.</p>
        </div>
      )}
      <Falla falla={falla}>{falla?.code === 'paso_vencido' && <Link href="/panel/ingresar/">Volver a ingresar</Link>}</Falla>
      <Boton type="submit" principal entero ocupado={ocupado} mientras="Comprobando…">Entrar</Boton>
      <button type="button" className="texto-boton" onClick={() => { setRecuperacion((v) => !v); mostrarFalla(null); }}>
        {recuperacion ? 'Usar el código del teléfono' : 'No tengo el teléfono: usar un código de recuperación'}
      </button>
    </form>
  );
}
