'use client';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import type { Editable } from '@/lib/panel/tipos';
import { Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Boton, Falla } from '../piezas';

/** Se empieza por el nombre: de ahí sale su dirección, y así no quedan cosas sin título dando vueltas. */
export function Nuevo({ kind, boton, campo, rotulo, ayuda, ruta, principal, enlace }: { kind: Editable; boton: string; campo: string; rotulo: string; ayuda?: string; ruta: string; principal?: boolean; enlace?: boolean }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [texto, setTexto] = useState('');
  const { ocupado, falla, enviar, mostrarFalla } = useEnvio();
  async function crear(e: FormEvent) {
    e.preventDefault();
    if (!texto.trim()) { mostrarFalla({ ok: false, code: 'validacion', message: 'Escribí algo para empezar.' }); return; }
    // De un enlace de Instagram, la dirección es el código de la publicación.
    const key = enlace ? texto.split(/[?#]/)[0]!.split('/').filter(Boolean).at(-1) ?? kind : texto;
    const r = await enviar(() => accion('documento.crear', { kind, key: key.slice(0, 120), draft: { [campo]: texto.trim() } }));
    if (r?.ok) router.push(`${ruta}${r.data.id}/`);
  }
  return (
    <>
      <Boton principal={principal} onClick={() => { setTexto(''); mostrarFalla(null); setAbierta(true); }}>{boton}</Boton>
      {abierta && (
        <Hoja titulo={boton} alCerrar={() => setAbierta(false)}>
          <form method="post" onSubmit={crear}>
            <Texto rotulo={rotulo} valor={texto} alCambiar={setTexto} ayuda={ayuda} problema={falla?.fields?.[campo]} autoComplete="off" enterKeyHint="done" autoCapitalize={enlace ? 'none' : 'sentences'} inputMode={enlace ? 'url' : undefined} />
            {!falla?.fields?.[campo] && <Falla falla={falla} />}
            <Boton type="submit" principal entero ocupado={ocupado} mientras="Creando…">Seguir</Boton>
          </form>
        </Hoja>
      )}
    </>
  );
}
