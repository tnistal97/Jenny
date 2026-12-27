'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { enumerar } from '@/domain/mensajes';
import { fail } from '@/domain/resultado';
import { avisar } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { estadoDeFoto, type Foto, tienePermiso } from '@/lib/panel/fotos';
import { useGuardador } from '@/lib/panel/guardador';
import type { Lugar } from '@/lib/panel/lectura';
import { Area, Texto } from '../campos';
import { Guardado } from '../editor/Guardado';
import { Hoja } from '../Hoja';
import { Pantalla } from '../Pantalla';
import { Boton, Falla } from '../piezas';
import { NuevoAcercamiento } from './NuevoAcercamiento';
import { Permisos } from './Permisos';
import { Punto } from './Punto';
import { Retirar } from './Retirar';

interface Datos { alt: string; focalX: number; focalY: number; sourceUrl: string; provisionalUntil: string | null }

export function FichaDeFoto({ foto, lugares, hoy, ultimoDia }: { foto: Foto; lugares: Lugar[]; hoy: string; ultimoDia: string }) {
  const router = useRouter();
  const [hoja, setHoja] = useState<'retirar' | 'acercar' | 'borrar' | null>(null);
  const { ocupado, falla, enviar } = useEnvio();
  const [guardado, g] = useGuardador<Datos, unknown>(`foto:${foto.id}`, {
    inicial: { alt: foto.alt ?? '', focalX: foto.focal.x, focalY: foto.focal.y, sourceUrl: foto.sourceUrl ?? '', provisionalUntil: foto.provisionalUntil },
    guardar: async (v, alCerrar) => { const r = await accion('foto.guardar', { ids: [foto.id], fields: { ...v } }, { alCerrar }); if (r.ok) router.refresh(); return r; },
    // Vaciarla para volver a escribirla la sacaría del sitio a los dos segundos.
    frenar: (v) => (foto.alt && !v.alt.trim() ? fail('validacion', 'Falta la descripción.', { alt: 'No puede quedar vacía: sin descripción, la foto no se muestra.' }) : null),
  });
  const v = guardado.valor;
  const campos = guardado.falla?.fields ?? {};
  const entera = foto.views.find((x) => x.id === 'completa');
  const acercamientos = foto.views.filter((x) => x.id !== 'completa');
  const volver = { texto: 'Fotos', ruta: '/panel/fotos/' };

  const vuelve = lugares.filter((l) => l.publicado).map((l) => l.dicho);
  async function recuperar() {
    const r = await enviar(async () => { const x = await accion('foto.recuperar', { id: foto.id }); return x.ok ? accion('foto.preparar', { id: foto.id, view: {} }, { espera: 90_000 }) : x; });
    if (r?.ok) avisar(vuelve.length && tienePermiso(foto) ? `Recuperada. Se ve otra vez en ${enumerar(vuelve)}.` : 'Recuperada. Todavía no se ve: revisá sus permisos.');
    router.refresh();
  }
  const borrar = hoja === 'borrar' && (
    <Hoja titulo="¿Borrar para siempre?" alCerrar={() => setHoja(null)}>
      <p>Se borra también el original. Esto no se puede deshacer.</p>
      <Falla falla={falla} />
      <Boton grave entero className="lleno" ocupado={ocupado} mientras="Borrando…" onClick={async () => { const r = await enviar(() => accion('foto.borrar', { id: foto.id })); if (r?.ok) { avisar('Foto borrada.'); router.push('/panel/fotos/'); router.refresh(); } }}>Borrar la foto</Boton>
    </Hoja>
  );
  const dondeEsta = (
    <section className="seccion">
      <h2>Dónde está</h2>
      {lugares.length === 0 ? <p className="suave">En ningún trabajo ni página.</p> : (
        <ul className="filas">{lugares.map((l) => <li key={l.ruta}><Link className="fila" href={l.ruta}><span className="cuerpo"><b>{l.nombre}</b><span>{l.publicado ? 'Publicado' : 'En un borrador'}</span></span></Link></li>)}</ul>
      )}
      {lugares.length === 0 ? <div><button type="button" className="texto-boton grave" onClick={() => setHoja('borrar')}>Borrar la foto</button></div>
        : <p className="chico suave">Para borrarla del todo, primero sacala de {lugares.length === 1 ? 'ahí' : 'esos lugares'}.</p>}
    </section>
  );

  if (foto.retired) {
    return (
      <Pantalla titulo="Foto retirada" volver={volver}>
        <section className="seccion">
          <p className="parrafo">Nadie la puede ver: sus archivos públicos se borraron. El original sigue guardado acá.</p>
          {foto.alt && <p className="suave parrafo">{foto.alt}</p>}
          {vuelve.length > 0 && tienePermiso(foto) && <p className="parrafo">Si la volvés a usar, aparece de nuevo en {enumerar(vuelve)}. Si te pidieron sacarla, antes marcá «Dijo que no» o quitala de ahí.</p>}
          {!hoja && <Falla falla={falla} />}
          <div><Boton ocupado={ocupado} mientras="Preparándola…" onClick={() => void recuperar()}>Volver a usarla</Boton></div>
        </section>
        <section className="seccion"><h2>Permisos</h2><Permisos de={foto.id} fotos={[foto]} alGuardar={() => router.refresh()} /></section>
        {dondeEsta}
        {borrar}
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Foto" volver={volver} bajada={estadoDeFoto(foto)} arriba={<Guardado estado={guardado.estado} />}
      alLado={<Boton grave onClick={() => setHoja('retirar')}>Retirar ya</Boton>}>
      <section className="seccion">
        {entera ? (
          <>
            <Punto que="Punto de interés" src={entera.src} ancho={entera.width} alto={entera.height} alt={entera.alt || 'La foto entera'} x={v.focalX / 100} y={v.focalY / 100} alCambiar={({ x, y }) => g.cambiar({ focalX: Math.round(x * 100), focalY: Math.round(y * 100) })} />
            <p className="chico suave">Tocá lo más importante, casi siempre los ojos. Cuando la foto se recorta para entrar en un lugar, ese punto queda adentro.</p>
          </>
        ) : (
          <div className="nota"><p>Falta terminar de prepararla.</p><Boton ocupado={ocupado} mientras="Preparándola…" onClick={async () => { await enviar(() => accion('foto.preparar', { id: foto.id, view: {} }, { espera: 90_000 })); router.refresh(); }}>Prepararla ahora</Boton></div>
        )}
      </section>
      <section className="seccion">
        <Area rotulo="Descripción para quien no puede verla" valor={v.alt} letras={300} alCambiar={(alt) => g.cambiar({ alt })} problema={campos.alt} ayuda="Qué se ve, como se lo contarías por teléfono a alguien. También la lee Google." />
      </section>
      <section className="seccion" id="permisos">
        <h2>Permisos</h2>
        <Permisos de={foto.id} fotos={[foto]} alGuardar={() => router.refresh()} />
        {v.provisionalUntil !== null && !tienePermiso(foto) && (
          <Texto rotulo="Mostrarla hasta el" type="date" min={hoy} max={ultimoDia} valor={v.provisionalUntil} alCambiar={(x) => { if (x) g.cambiar({ provisionalUntil: x }); }} problema={campos.provisionalUntil} ayuda="Es un plazo para conseguir el permiso: 30 días como máximo, desde hoy." />
        )}
      </section>
      <section className="seccion">
        <header><h2>Acercamientos</h2><p className="chico suave">Recortes de esta misma foto, para mostrar tu trabajo de cerca.</p></header>
        {acercamientos.length > 0 && (
          <ul className="recortes">
            {acercamientos.map((x) => (
              <li key={x.id}>
                <img src={x.mini} alt={x.alt} loading="lazy" width={x.width} height={x.height} />
                <span>{x.name}</span>
                <button type="button" className="texto-boton" onClick={async () => { const r = await enviar(() => accion('foto.quitarDetalle', { id: foto.id, view: x.id })); if (r?.ok) { avisar('Se borró el acercamiento. Donde estaba, se ve la foto entera.'); router.refresh(); } }}>Borrar<span className="oculto"> {x.name}</span></button>
              </li>
            ))}
          </ul>
        )}
        {!hoja && <Falla falla={falla} />}
        <div><Boton disabled={!entera} onClick={() => setHoja('acercar')}>Nuevo acercamiento</Boton></div>
      </section>
      <section className="seccion">
        <Texto rotulo="De dónde salió (opcional)" type="url" inputMode="url" valor={v.sourceUrl} alCambiar={(sourceUrl) => g.cambiar({ sourceUrl })} problema={campos.sourceUrl} autoCapitalize="none" autoCorrect="off" placeholder="https://www.instagram.com/p/…" ayuda="El enlace de la publicación original. Queda solo acá." />
      </section>
      {dondeEsta}
      {borrar}
      {hoja === 'retirar' && <Retirar foto={foto} lugares={lugares} alCerrar={() => { setHoja(null); router.refresh(); }} />}
      {hoja === 'acercar' && <NuevoAcercamiento foto={foto} alCerrar={() => setHoja(null)} alCrear={() => { setHoja(null); avisar('Acercamiento creado.'); router.refresh(); }} />}
    </Pantalla>
  );
}
