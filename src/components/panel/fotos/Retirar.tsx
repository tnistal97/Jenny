'use client';
import { useState } from 'react';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { type Foto, tienePermiso } from '@/lib/panel/fotos';
import type { Lugar } from '@/lib/panel/lectura';
import { enumerar } from '@/domain/mensajes';
import { Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Boton, Falla } from '../piezas';

/** Cuántas de las direcciones que tenía la foto todavía abren. Sin usar lo que haya guardado este celular. */
async function cuantasAbren(urls: string[]): Promise<number | 'corte'> {
  try {
    const r = await Promise.all(urls.map((u) => fetch(u, { cache: 'no-store', credentials: 'omit' }).then((x) => x.status !== 404)));
    return r.filter(Boolean).length;
  } catch {
    return 'corte';
  }
}

/** Dos toques: abrir esta hoja y confirmar. Después comprueba, dirección por dirección, que ya no esté. */
export function Retirar({ foto, lugares, alCerrar }: { foto: Foto; lugares: Lugar[]; alCerrar: () => void }) {
  const [motivo, setMotivo] = useState('');
  const [urls, setUrls] = useState<string[] | null>(null);
  const [abren, setAbren] = useState<number | 'corte' | null>(null);
  /** De la carga inicial, hasta que se cierra la puesta en marcha: no dependen del panel. */
  const [viejas, setViejas] = useState(0);
  const { ocupado, falla, enviar } = useEnvio();
  const publicada = lugares.filter((l) => l.publicado);

  async function comprobar(lista: string[]) { setAbren(null); setAbren(await cuantasAbren(lista)); }
  async function retirar() {
    const r = await enviar(() => accion('foto.retirar', { id: foto.id, reason: motivo }));
    if (r?.ok) {
      setUrls(r.data.urls);
      const deAntes = await cuantasAbren(r.data.old);
      setViejas(deAntes === 'corte' ? r.data.old.length : deAntes);
      await comprobar(r.data.urls);
    }
  }

  if (urls) {
    return (
      <Hoja titulo={abren === null ? 'Retirando…' : abren === 0 && viejas === 0 ? 'Retirada' : abren === 0 ? 'Falta un paso' : 'Falta comprobarlo'} alCerrar={alCerrar}>
        <div role="status" className="grupo">
          {abren === null ? <p>Ya salió del sitio. Comprobando que nadie la pueda abrir…</p> : abren === 0 && viejas > 0 ? (
            <>
              <p><b>Ya no está en ninguna página,</b> pero quien tenga guardada la dirección de antes todavía la puede abrir.</p>
              <p>Eso no se cierra desde acá: hace falta que quien mantiene el sitio lo vuelva a publicar con el último paso de la puesta en marcha. Avisale hoy.</p>
            </>
          ) : abren === 0 ? (
            <>
              <p><b>La foto ya no está.</b> {urls.length > 0 && <>Probamos {urls.length === 1 ? 'su dirección y no abre' : `sus ${urls.length} direcciones y ninguna abre`}: {urls.length === 1 ? 'da' : 'dan'} «no encontrada» (404).</>}</p>
              {publicada.length > 0 && <p>Se sacó de {enumerar(publicada.map((l) => l.dicho))}. Si era su única foto, ese trabajo dejó de verse.</p>}
              <p className="chico suave">Quien la haya abierto hoy puede tenerla guardada en su teléfono hasta mañana. Si está en Instagram, hay que borrarla allá.</p>
            </>
          ) : abren === 'corte' ? <p>Ya salió del sitio. Se cortó la conexión antes de comprobar que nadie la pueda abrir.</p>
            : <p>Salió del sitio, pero {abren === 1 ? 'una de sus direcciones todavía abre' : `${abren} de sus ${urls.length} direcciones todavía abren`}. Puede tardar un minuto. Comprobá de nuevo.</p>}
        </div>
        {abren !== null && abren !== 0 && <Boton entero onClick={() => void comprobar(urls)}>Comprobar de nuevo</Boton>}
        {abren === 0 && <Boton principal entero onClick={alCerrar}>Listo</Boton>}
      </Hoja>
    );
  }
  return (
    <Hoja titulo="¿Retirar esta foto?" alCerrar={alCerrar}>
      <p>{publicada.length ? <>Sale ahora mismo de {enumerar(publicada.map((l) => l.dicho))}.</> : 'Hoy no se ve en el sitio.'} Sus archivos públicos se borran{foto.views.length === 2 ? ', también el de su acercamiento' : foto.views.length > 2 ? `, también los de sus ${foto.views.length - 1} acercamientos` : ''}.</p>
      <Texto rotulo="Motivo (opcional)" valor={motivo} letras={200} alCambiar={setMotivo} placeholder="Me lo pidió por WhatsApp" enterKeyHint="done" />
      <Falla falla={falla} />
      <Boton grave entero className="lleno" ocupado={ocupado} mientras="Retirando…" onClick={() => void retirar()}>Retirar ya</Boton>
      <p className="chico suave">El original queda guardado acá, sin que nadie lo vea, por si hay que volver atrás.{!tienePermiso(foto) && ' Para volver a mostrarla van a hacer falta los dos permisos: el plazo no vuelve.'}</p>
    </Hoja>
  );
}
