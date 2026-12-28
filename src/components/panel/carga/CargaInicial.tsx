'use client';
import { useState } from 'react';
import type { Failure, Result } from '@/domain/resultado';
import { addDays } from '@/lib/fechas';
import { accion, cargar, esPasajero } from '@/lib/panel/cliente';
import { diaCompleto, plural } from '@/lib/panel/palabras';
import { Opciones, Texto } from '../campos';
import { Boton, Falla } from '../piezas';

interface Foto { id: string; nombre: string; mini: string | null; lista: boolean }
type Paso = 'elegir' | 'pasando' | 'cortada' | 'hecha';
const NOMBRE: Record<string, string> = { proyecto: 'Trabajo', pagina: 'Texto', servicio: 'Servicio', categoria: 'Categoría', pregunta: 'Pregunta' };

const pausa = (ms: number) => new Promise((listo) => { setTimeout(listo, ms); });
/** Tres intentos: un corte de un momento no tiene que notarse. */
async function insistir<T>(pedido: () => Promise<Result<T>>): Promise<Result<T>> {
  for (let i = 0; ; i++) {
    const r = await pedido();
    if (r.ok || !esPasajero(r) || i === 2) return r;
    await pausa(1_000 * 2 ** i);
  }
}

export function CargaInicial({ hoy, maximo, fotos }: { hoy: string; maximo: number; fotos: Foto[] }) {
  const [plazo, setPlazo] = useState<string | null>(null);
  const [otro, setOtro] = useState('');
  const [paso, setPaso] = useState<Paso>('elegir');
  const [listas, setListas] = useState(() => new Set(fotos.filter((f) => f.lista).map((f) => f.id)));
  const [actual, setActual] = useState<string | null>(null);
  const [falla, setFalla] = useState<Failure | null>(null);
  const [problema, setProblema] = useState<string>();
  const [resultado, setResultado] = useState<{ published: number; drafts: Array<{ key: string; missing: string }> } | null>(null);

  const ultimo = addDays(hoy, maximo);
  const hasta = plazo === 'otro' ? otro : plazo;

  async function pasar() {
    if (!hasta || hasta < hoy || hasta > ultimo) { setProblema(hasta ? `Tiene que ser entre hoy y el ${diaCompleto(ultimo)}.` : 'Elegí hasta qué día se pueden mostrar.'); return; }
    setProblema(undefined);
    setFalla(null);
    setPaso('pasando');
    for (const f of fotos) {
      if (listas.has(f.id)) continue;
      setActual(f.id);
      const r = await insistir(() => accion('importar.foto', { id: f.id, until: hasta }, { espera: 90_000 }));
      if (!r.ok) { setFalla(r); setActual(null); setPaso('cortada'); return; }
      listas.add(f.id);
      setListas(new Set(listas));
    }
    setActual(null);
    const r = await insistir(() => accion('importar.contenido', {}, { espera: 90_000 }));
    if (!r.ok && r.code !== 'hecha') { setFalla(r); setPaso('cortada'); return; }
    setResultado(r.ok ? r.data : { published: 0, drafts: [] });
    setPaso('hecha');
  }

  if (paso === 'hecha' && resultado) {
    return (
      <section className="seccion" role="status">
        <header>
          <h2>Listo</h2>
          <p className="parrafo">El sitio ya muestra lo que hay en el panel. De ahora en más, lo que cambies acá es lo que ve la gente.</p>
        </header>
        {resultado.drafts.length > 0 && (
          <>
            <p>{resultado.drafts.length === 1 ? 'Quedó algo en borrador, porque le falta un dato:' : 'Esto quedó en borrador, porque le falta algún dato:'}</p>
            <ul className="filas">{resultado.drafts.map((d) => { const [tipo = '', clave = ''] = d.key.split('/'); return <li key={d.key} className="fila"><span className="cuerpo"><b>{NOMBRE[tipo] ?? tipo}: {clave.replaceAll('-', ' ')}</b><span>{d.missing}</span></span></li>; })}</ul>
          </>
        )}
        <p className="parrafo">Lo que sigue es pedir los permisos: tenés hasta el {hasta && diaCompleto(hasta)}.</p>
        <Boton principal entero onClick={() => cargar('/panel/')}>Ir al inicio</Boton>
      </section>
    );
  }

  const pasando = paso === 'pasando';
  return (
    <>
      <section className="seccion">
        <header>
          <h2>¿Hasta qué día se pueden mostrar?</h2>
          <p className="parrafo">Estas fotos ya estaban en tu web, pero no hay constancia de que la persona que aparece y quien la fotografió estén de acuerdo. Elegí un plazo para pedirles permiso.</p>
          <p className="parrafo suave">Son {maximo} días como máximo porque es un plazo, no un permiso. Cuando se cumple, la foto que no lo tenga desaparece sola del sitio. En la portada no entra ninguna hasta tener los dos permisos.</p>
        </header>
        <fieldset disabled={pasando || listas.size > 0 && paso === 'cortada'} className="grupo">
          <Opciones rotulo="Plazo" valor={plazo} alCambiar={(v) => { setPlazo(v); setProblema(undefined); }} problema={plazo === 'otro' ? undefined : problema}
            opciones={[
              [addDays(hoy, 7), 'Una semana', `Hasta el ${diaCompleto(addDays(hoy, 7))}`],
              [addDays(hoy, 14), 'Dos semanas', `Hasta el ${diaCompleto(addDays(hoy, 14))}`],
              [ultimo, `${maximo} días`, `Hasta el ${diaCompleto(ultimo)}: es el máximo`],
              ['otro', 'Otro día'],
            ]} />
          {plazo === 'otro' && <Texto rotulo="Hasta el día" type="date" min={hoy} max={ultimo} valor={otro} alCambiar={(v) => { setOtro(v); setProblema(undefined); }} problema={problema} />}
        </fieldset>
      </section>

      <section className="seccion">
        <header className="extremos"><h2>{plural(fotos.length, 'foto', 'fotos')}</h2><span className="chico suave cifra" role="status">{paso !== 'elegir' && `${listas.size} de ${fotos.length}`}</span></header>
        {paso !== 'elegir' && <progress max={fotos.length} value={listas.size} aria-label="Fotos que ya pasaron" />}
        <ul className="carga">
          {fotos.map((f) => (
            <li key={f.id} data-estado={listas.has(f.id) ? 'lista' : actual === f.id ? 'pasando' : 'espera'}>
              {f.mini ? <img src={f.mini} alt="" loading="lazy" /> : <span className="hueco" />}
              {paso !== 'elegir' && <small>{listas.has(f.id) ? 'Lista' : actual === f.id ? 'Pasando…' : 'Falta'}</small>}
            </li>
          ))}
        </ul>
        <Falla falla={falla}><p>Lo que ya pasó no se pierde: van {listas.size} de {fotos.length}.</p></Falla>
        <Boton principal entero ocupado={pasando} mientras={listas.size === fotos.length ? 'Pasando los textos…' : `Pasando la foto ${Math.min(listas.size + 1, fotos.length)} de ${fotos.length}…`} onClick={pasar}>
          {paso === 'cortada' ? 'Seguir' : 'Pasar todo al panel'}
        </Boton>
        <p className="chico suave">Dejá esta pantalla abierta hasta que termine. Si se corta, volvés y sigue donde quedó.</p>
      </section>
    </>
  );
}
