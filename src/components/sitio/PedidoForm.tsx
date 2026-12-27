'use client';
// Pedido de presupuesto para una producción. En una sola página, con cinco respuestas obligatorias. Los
// errores aparecen al enviar, cada uno junto a su campo, y se retiran apenas se corrigen.
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { DURATION_LABEL, DURATIONS, type InquiryResponse, PRODUCTION_SERVICE_LABEL, PRODUCTION_SERVICES, type ProductionService } from '@/domain/pedidos';
import { PRODUCTION_TYPE_LABEL, PRODUCTION_TYPES } from '@/domain/estados';
import { diaEnPalabras, enumerar, fullRequestMessage, whatsappUrl } from '@/domain/mensajes';
import { getAttribution } from '@/lib/atribucion';
import { medir } from '@/lib/medir';
import { type CampoPedido, type Entrega, enviarANetlify, type PedidoValores, revisarPedido } from '@/lib/pedido';
import { Copiar } from './Copiar';
import { Escrito } from './Escrito';
import { Palabra } from './Letra';

interface Props { entrega: Entrega; whatsapp: string | null; instagram: string | null; referencias: Record<string, string>; bajada?: string }
type Final = { modo: 'recibido'; ref: string | null; whatsapp: string | null; resumen: Array<[string, string]>; donde: string } | { modo: 'mensaje'; mensaje: string };

const leer = (form: HTMLFormElement): PedidoValores => {
  const d = new FormData(form);
  const uno = (n: string) => String(d.get(n) ?? '').trim();
  return {
    type: uno('type') as PedidoValores['type'], services: d.getAll('services').map(String), people: uno('people'), date: uno('date'), dateTbd: d.get('dateTbd') !== null,
    duration: uno('duration') || 'no-se', location: uno('location'), name: uno('name'), company: uno('company'), email: uno('email'), phone: uno('phone'), detail: uno('detail'), when: uno('when'),
  };
};

export function PedidoForm({ entrega, whatsapp, instagram, referencias, bajada }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const aviso = useRef<HTMLDivElement>(null);
  const abierto = useRef(0);
  const [errores, setErrores] = useState<Partial<Record<CampoPedido, string>>>({});
  const [resumenErrores, setResumenErrores] = useState<Array<[CampoPedido, string]>>([]);
  const [falla, setFalla] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [sinFecha, setSinFecha] = useState(false);
  const [referencia, setReferencia] = useState<{ clave: string; titulo: string } | null>(null);
  const [final, setFinal] = useState<Final | null>(null);

  useEffect(() => {
    abierto.current = Date.now();
    // Llega desde un trabajo: /producciones/?trabajo=sombra-lila-metalizada#pedido
    const clave = new URLSearchParams(location.search).get('trabajo');
    // La página es estática: la dirección se lee recién acá, después del primer dibujo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (clave && referencias[clave]) setReferencia({ clave, titulo: referencias[clave] });
  }, [referencias]);
  useEffect(() => { if (falla || resumenErrores.length > 1) aviso.current?.focus(); }, [falla, resumenErrores]);
  // Al terminar, la pantalla arranca por el título: con un brief largo, enfocar la caja sola dejaba a la vista el medio del texto.
  useEffect(() => { if (final) { aviso.current?.focus({ preventScroll: true }); aviso.current?.scrollIntoView({ block: 'start' }); } }, [final]);

  const campo = (n: CampoPedido) => form.current?.querySelector<HTMLInputElement>(`[name="${n}"]`);
  const mostrar = (faltan: Array<[CampoPedido, string]>) => {
    setErrores(Object.fromEntries([...faltan].reverse()));
    setResumenErrores(faltan);
    if (faltan.length === 1) campo(faltan[0]![0])?.focus();
  };

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando || !form.current) return;
    setFalla(null);
    const v = leer(form.current);
    const faltan = revisarPedido(v);
    mostrar(faltan);
    if (faltan.length) return;

    const servicios = v.services.map((s) => PRODUCTION_SERVICE_LABEL[s as ProductionService]);
    const tipo = v.type as keyof typeof PRODUCTION_TYPE_LABEL;
    const duracion = v.duration === 'no-se' ? null : DURATION_LABEL[v.duration as keyof typeof DURATION_LABEL];
    const mensaje = fullRequestMessage({ type: tipo, services: servicios, people: Number(v.people) || null, date: v.dateTbd ? null : v.date, location: v.location, name: v.name, company: v.company, duration: duracion, detail: v.detail, reference: referencia?.titulo, when: v.dateTbd ? v.when : null, email: v.email, phone: v.phone });
    const aDefinir = v.when ? `A definir, más o menos ${v.when}` : 'A definir';
    if (entrega === 'mensaje') { setFinal({ modo: 'mensaje', mensaje }); return; }

    const resumen = ([
      ['Producción', PRODUCTION_TYPE_LABEL[tipo]], ['Fecha', v.dateTbd ? aDefinir : diaEnPalabras(v.date)], ['Lugar', v.location], ['Personas', v.people], ['Servicios', enumerar(servicios)],
      ['Duración', duracion ?? ''], ['Referencia', referencia?.titulo ?? ''],
    ] satisfies Array<[string, string]>).filter(([, x]) => x);
    setEnviando(true);
    try {
      if (entrega === 'netlify') {
        const trampa = (form.current.elements.namedItem('website') as HTMLInputElement | null)?.value ?? '';
        const listo = await enviarANetlify('pedido', { website: trampa, Producción: PRODUCTION_TYPE_LABEL[tipo], Fecha: v.dateTbd ? aDefinir : v.date, Lugar: v.location, Personas: v.people, Servicios: enumerar(servicios), Duración: duracion ?? '', Nombre: v.name, Marca: v.company, Email: v.email, WhatsApp: v.phone, Detalle: v.detail, Referencia: referencia?.titulo ?? '' });
        if (!listo) throw new Error('netlify');
        setFinal({ modo: 'recibido', ref: null, whatsapp: whatsapp && whatsappUrl(whatsapp, mensaje), resumen, donde: v.email || v.phone });
        return;
      }
      const r = await fetch('/api/consultas/', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        // Con la fecha sin definir, lo que escribió va con el detalle: Jenny lo lee junto.
        body: JSON.stringify({ kind: 'produccion', ...v, detail: (v.dateTbd && v.when ? `Más o menos ${v.when}. ${v.detail}` : v.detail).slice(0, 2000), date: v.date || null, reference: referencia?.titulo ?? null, page: 'producciones', attribution: getAttribution(), startedAt: abierto.current, website: (form.current.elements.namedItem('website') as HTMLInputElement | null)?.value ?? '' }),
      });
      const datos = (await r.json()) as InquiryResponse;
      if (datos.ok) { medir('consulta_enviada'); setFinal({ modo: 'recibido', ref: datos.ref, whatsapp: datos.whatsappUrl, resumen, donde: v.email || v.phone }); return; }
      if (datos.error.fields) mostrar(Object.entries(datos.error.fields) as Array<[CampoPedido, string]>);
      else setFalla(datos.error.message);
    } catch {
      setFalla('No pudimos enviarlo. Lo que escribiste sigue acá: probá de nuevo o mandalo por WhatsApp.');
    } finally {
      setEnviando(false);
    }
  }

  // Un error se va apenas deja de ser cierto, aunque se haya corregido en otro campo: un WhatsApp resuelve la falta de email.
  const alEscribir = () => {
    if (!form.current || Object.keys(errores).length === 0) return;
    const siguen = new Set<string>(revisarPedido(leer(form.current)).map(([n]) => n));
    if (Object.keys(errores).some((n) => !siguen.has(n))) setErrores((e) => Object.fromEntries(Object.entries(e).filter(([n]) => siguen.has(n))) as typeof e);
  };
  const error = (n: CampoPedido) => <p className="error" id={`pedido-${n}-error`}>{errores[n]}</p>;
  /** El casillero de un dato: se invierte entero cuando falta algo. */
  const casillero = (n: CampoPedido, ancho = '') => ['casillero', ancho, errores[n] && 'con-error'].filter(Boolean).join(' ');
  const descrito = (n: CampoPedido, ayuda = false) => [ayuda && `pedido-${n}-ayuda`, errores[n] && `pedido-${n}-error`].filter(Boolean).join(' ') || undefined;
  const marca = (n: CampoPedido, ayuda = false) => ({ 'aria-invalid': errores[n] ? true : undefined, 'aria-describedby': descrito(n, ayuda) });

  return (
    <>
    {final && (
      <div className="hoja papel form-listo" tabIndex={-1} ref={aviso} data-contacto="">
        {final.modo === 'recibido' ? (
          <>
            <h2 className="titulo titulo-largo alta">Recibimos tu pedido.</h2>
            <p>{final.ref ? `Es el ${final.ref}. ` : ''}Jenny te responde a {final.donde}. Hasta que ella te diga que sí, la fecha sigue libre.</p>
            <dl>{final.resumen.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>
            {final.whatsapp && <a className="boton alta con-tilde" href={final.whatsapp} data-wa="">Avisarle también por WhatsApp</a>}
          </>
        ) : (
          <>
            <h2 className="titulo titulo-largo alta con-tilde">Tu pedido está escrito. Falta mandarlo.</h2>
            <Escrito texto={final.mensaje} />
            <div className="hoja-salidas">
              {whatsapp && <a className="boton alta" href={whatsappUrl(whatsapp, final.mensaje)} data-wa="">Mandarlo por WhatsApp</a>}
              <Copiar texto={final.mensaje} />
              <button type="button" className="enlace" onClick={() => setFinal(null)}>Corregir el pedido</button>
            </div>
            {!whatsapp && instagram && <p>Copialo y mandáselo por <a className="enlace" href={`https://ig.me/m/${instagram}`}>mensaje de Instagram</a>.</p>}
          </>
        )}
      </div>
    )}
    {/* La hoja de una producción: cada dato, en su casillero. Con método y destino: si alguien envía antes de que cargue el
        JavaScript, el servidor contesta igual y los datos no quedan escritos en la dirección de la página. Al enviarla no se
        borra, se esconde. */}
    <form className="hoja papel form form-pedido" id="pedido" aria-labelledby="pedido-titulo" hidden={!!final} ref={form} onSubmit={enviar} onInput={alEscribir} method="post" action="/api/consultas/" noValidate>
      <input type="hidden" name="kind" value="produccion" /><input type="hidden" name="page" value="producciones" />
      <div className="hoja-cima">
        <h2 id="pedido-titulo" className="hoja-titulo"><Palabra texto="Hoja de producción" /></h2>
        <dl>
          {entrega === 'base' && <div><dt>Número de pedido</dt><dd>Sale al enviarla</dd></div>}
          {referencia && <div className="form-referencia"><dt>Referencia</dt><dd>{referencia.titulo} <button type="button" onClick={() => setReferencia(null)}>Quitar</button></dd></div>}
          <div><dt>Maquillaje</dt><dd className="alta de-jenny">Jenny Rojas</dd></div>
        </dl>
        <p>{bajada} <a className="enlace" href="/contacto/">Es para mí, no para una producción</a></p>
      </div>
      {resumenErrores.length > 1 && (
        <div className="form-errores" role="alert" tabIndex={-1} ref={aviso}>
          <p><strong>Hay {resumenErrores.length} datos para revisar.</strong></p>
          <ul>{resumenErrores.map(([n, t]) => <li key={`${n}${t}`}><a href="#pedido" onClick={(e) => { e.preventDefault(); campo(n)?.focus(); }}>{t}</a></li>)}</ul>
        </div>
      )}
      <fieldset className="parte-hoja">
        <legend className="alta con-tilde">La producción</legend>
        <div className="casillas">
          <fieldset className={casillero('type')} aria-describedby={errores.type && 'pedido-type-error'}>
            <legend>Tipo de producción <span className="marca">obligatorio</span></legend>
            {error('type')}
            <div className="opciones de-tres">{PRODUCTION_TYPES.map((t) => <label className="opcion" key={t}><input type="radio" name="type" value={t} /><span>{PRODUCTION_TYPE_LABEL[t]}</span></label>)}</div>
          </fieldset>
          <fieldset className={casillero('services', 'largo')} aria-describedby={descrito('services', true)}>
            <legend>¿Qué necesitás? <span className="marca">obligatorio</span></legend>
            <p className="ayuda" id="pedido-services-ayuda">Si del pelo se ocupa otra persona, no lo marques.</p>
            {error('services')}
            <div className="opciones de-cuatro">{PRODUCTION_SERVICES.map((s) => <label className="opcion" key={s}><input type="checkbox" name="services" value={s} /><span>{PRODUCTION_SERVICE_LABEL[s]}</span></label>)}</div>
          </fieldset>
          <div className={casillero('people', 'corto')}>
            <label htmlFor="pedido-people">¿Cuántas personas se preparan?</label>
            <p className="ayuda" id="pedido-people-ayuda">Modelos, talentos o invitados. Un número aproximado sirve.</p>
            <input id="pedido-people" name="people" type="text" inputMode="numeric" maxLength={3} {...marca('people', true)} />
            {error('people')}
          </div>
        </div>
      </fieldset>
      <fieldset className="parte-hoja">
        <legend className="alta con-tilde">Cuándo y dónde</legend>
        <div className="casillas">
          <div className={casillero('date', 'medio')}>
            <label htmlFor="pedido-date">Fecha <span className="marca">obligatorio</span></label>
            <p className="ayuda" id="pedido-date-ayuda">Si son varios días, poné el primero.</p>
            <input id="pedido-date" name="date" type="date" disabled={sinFecha} {...marca('date', true)} />
            {error('date')}
            <div className="opciones"><label className="opcion opcion-suelta"><input type="checkbox" name="dateTbd" checked={sinFecha} onChange={(e) => { setSinFecha(e.target.checked); if (e.target.checked) setErrores(({ date: _, ...resto }) => resto); }} /><span>Todavía no está definida</span></label></div>
            {sinFecha && <><label className="cuando" htmlFor="pedido-when">¿Más o menos cuándo?</label><input id="pedido-when" name="when" type="text" maxLength={60} placeholder="en marzo, un fin de semana…" /></>}
          </div>
          <div className="casillero medio">
            <label htmlFor="pedido-location">Ubicación</label>
            <p className="ayuda" id="pedido-location-ayuda">Estudio, locación o barrio.</p>
            <input id="pedido-location" name="location" type="text" maxLength={120} aria-describedby="pedido-location-ayuda" />
          </div>
          <fieldset className="casillero" aria-describedby="pedido-duration-ayuda">
            <legend>Duración estimada</legend>
            <p className="ayuda" id="pedido-duration-ayuda">Desde que empieza el maquillaje.</p>
            <div className="opciones de-cuatro">{DURATIONS.map((d) => <label className="opcion" key={d}><input type="radio" name="duration" value={d} defaultChecked={d === 'no-se'} /><span>{DURATION_LABEL[d].replace(' h)', '\u00a0h)')}</span></label>)}</div>
          </fieldset>
        </div>
      </fieldset>
      <fieldset className="parte-hoja">
        <legend className="alta con-tilde">Por dónde te responde</legend>
        <div className="casillas">
          <div className={casillero('name', 'medio')}>
            <label htmlFor="pedido-name">Tu nombre <span className="marca">obligatorio</span></label>
            <input id="pedido-name" name="name" type="text" maxLength={80} autoComplete="name" {...marca('name')} />
            {error('name')}
          </div>
          <div className="casillero medio">
            <label htmlFor="pedido-company">Marca, estudio o medio</label>
            <p className="ayuda" id="pedido-company-ayuda">Si es un proyecto propio, dejalo vacío.</p>
            <input id="pedido-company" name="company" type="text" maxLength={100} autoComplete="organization" aria-describedby="pedido-company-ayuda" />
          </div>
          <div className={casillero('email', 'medio')}>
            <label htmlFor="pedido-email">Email <span className="marca">uno de los dos</span></label>
            <input id="pedido-email" name="email" type="email" maxLength={160} autoComplete="email" {...marca('email')} />
            {error('email')}
          </div>
          <div className={casillero('phone', 'medio')}>
            <label htmlFor="pedido-phone">WhatsApp <span className="marca">uno de los dos</span></label>
            <input id="pedido-phone" name="phone" type="tel" maxLength={30} autoComplete="tel" {...marca('phone')} />
            {error('phone')}
          </div>
          <div className="casillero">
            <label htmlFor="pedido-detail">Información adicional</label>
            <p className="ayuda" id="pedido-detail-ayuda">Idea, referencias, hora de citación, cambios de look, uso de las imágenes. Si ya tenés el brief, pegalo acá y completá solo lo obligatorio.</p>
            <textarea id="pedido-detail" name="detail" rows={5} maxLength={2000} aria-describedby="pedido-detail-ayuda" />
          </div>
        </div>
      </fieldset>
      <p className="trampa" aria-hidden="true"><label>No completes este campo <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label></p>
      <div className="hoja-cierre">
        <button type="submit" className="alta" disabled={enviando}>{enviando ? 'Enviando…' : entrega === 'mensaje' ? 'Armar el pedido' : 'Enviar pedido'}</button>
        {falla && <div className="error" role="alert" tabIndex={-1} ref={aviso}>{falla}</div>}
        <p className="ayuda">{entrega === 'mensaje' ? 'Se arma el mensaje con todos los datos y lo mandás vos.' : 'Al enviar aceptás que Jenny guarde estos datos, en servidores de Estados Unidos, para responderte.'} <a href="/privacidad/">Privacidad</a></p>
      </div>
    </form>
    </>
  );
}
