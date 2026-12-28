'use client';
import { useRouter } from 'next/navigation';
import { avisar } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { Boton, Falla } from '../piezas';

/** Publica juntos los cambios de lo que ya está en el sitio: todos o ninguno. */
export function PublicarTodos({ ids }: { ids: string[] }) {
  const router = useRouter();
  const { ocupado, falla, enviar } = useEnvio();
  if (ids.length < 2) return null;
  return (
    <>
      <Falla falla={falla}>{falla?.fields && <ul>{Object.values(falla.fields).map((t) => <li key={t}>{t}</li>)}</ul>}</Falla>
      <div><Boton ocupado={ocupado} mientras="Publicando…" onClick={async () => {
        const r = await enviar(() => accion('documento.publicar', { ids: ids.slice(0, 60) }));
        if (r?.ok) { avisar('Publicado. Ya se ve en el sitio.'); router.refresh(); }
      }}>Publicar los {ids.length} cambios</Boton></div>
    </>
  );
}
