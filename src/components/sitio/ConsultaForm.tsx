'use client';
// Consulta de una clienta. Si hay un WhatsApp cargado, ningún dato es obligatorio: arma el mensaje y abre el
// chat, y el sitio no guarda nada de lo que escribió. Si todavía no hay número, pide un nombre y una forma de
// responderle, o le deja el mensaje listo para mandar por Instagram.
import { type FormEvent, Fragment, useEffect, useRef, useState } from 'react';
import type { InquiryResponse } from '@/domain/pedidos';
import { CRAFTS, type Craft } from '@/domain/estados';
import { clientMessage, newCode, whatsappUrl } from '@/domain/mensajes';
import { getAttribution } from '@/lib/atribucion';
import { today } from '@/lib/fechas';
import { medir, midiendo } from '@/lib/medir';
import { type Entrega, enviarANetlify } from '@/lib/pedido';
import { Copiar } from './Copiar';
import { Escrito } from './Escrito';
import { Titulo } from './Letra';

const NOMBRE: Record<Craft, string> = { makeup: 'Maquillaje', hair: 'Peinado', brows: 'Cejas' };
interface Props { entrega: Entrega; whatsapp: string | null; instagram: string | null; pagina: string; titulo: string; bajada?: string; nivel?: 'h1' | 'h2'; servicio?: Craft; /** Clave → título de cada trabajo: la carta nombra el que venía mirando. */ referencias?: Record<string, string>; id?: string }
type Final = { modo: 'chat'; url: string; mensaje: string } | { modo: 'recibida'; donde: string } | { modo: 'mensaje'; mensaje: string };

export function ConsultaForm({ entrega, whatsapp, instagram, pagina, titulo, bajada, nivel = 'h2', servicio, referencias, id = 'consulta' }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const aviso = useRef<HTMLDivElement>(null);
  const abierto = useRef(0);
  const [fecha, setFecha] = useState('');
  const [referencia, setReferencia] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [final, setFinal] = useState<Final | null>(null);
  const guarda = !whatsapp && entrega !== 'mensaje';
  useEffect(() => {
    abierto.current = Date.now();
    // La página es estática: de dónde viene se lee recién acá. /contacto/?trabajo=piel-satinada, /contacto/?servicio=cejas
    const q = new URLSearchParams(location.search), campo = (selector: string) => form.current?.querySelector<HTMLInputElement>(selector);
    const oficio = CRAFTS.find((c) => NOMBRE[c].toLowerCase() === q.get('servicio')), casilla = oficio && campo(`[name=services][value=${oficio}]`);
    if (casilla) casilla.checked = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReferencia(referencias?.[q.get('trabajo') ?? ''] ?? null);
    // Al volver con Atrás, el navegador repone lo escrito antes de que esto cargue: una fecha puesta no puede verse vacía.
    setFecha(campo('[name=date]')?.value ?? '');
  }, [referencias]);
  // La pantalla arranca por el título, no por el medio de un mensaje largo.
  useEffect(() => { if (final) { aviso.current?.focus({ preventScroll: true }); aviso.current?.scrollIntoView({ block: 'start' }); } }, [final]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando || !form.current) return;
    const d = new FormData(form.current);
    const uno = (n: string) => String(d.get(n) ?? '').trim();
    const services = d.getAll('services').map(String) as Craft[];
    const codigo = midiendo() ? newCode() : undefined;
    const mensaje = clientMessage({ services: services.map((s) => NOMBRE[s]), date: uno('date'), zone: uno('zone'), detail: uno('detail'), name: uno('name'), reference: referencia }, pagina, codigo);
    if (whatsapp) {
      const url = whatsappUrl(whatsapp, mensaje);
      medir('whatsapp_click', codigo);
      setFinal({ modo: 'chat', url, mensaje });
      // En el mismo toque: si no, el navegador de Instagram lo bloquea.
      location.href = url;
      return;
    }
    if (!guarda) { setFinal({ modo: 'mensaje', mensaje }); return; }

    const faltan = { ...(uno('name') ? {} : { name: 'Escribí tu nombre.' }), ...(uno('contact').length >= 3 ? {} : { contact: 'Dejá un WhatsApp, un email o tu Instagram para que Jenny te pueda responder.' }) };
    setErrores(faltan);
    if (Object.keys(faltan).length) { form.current.querySelector<HTMLInputElement>(`[name="${Object.keys(faltan)[0]}"]`)?.focus(); return; }
    setEnviando(true);
    try {
      if (entrega === 'netlify') {
        if (!(await enviarANetlify('consulta', { website: uno('website'), Servicios: services.map((s) => NOMBRE[s]).join(', '), Fecha: uno('date'), Zona: uno('zone'), Nombre: uno('name'), Contacto: uno('contact'), Detalle: uno('detail'), Referencia: referencia ?? '' }))) throw new Error('netlify');
        setFinal({ modo: 'recibida', donde: uno('contact') });
        return;
      }
      const r = await fetch('/api/consultas/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'clienta', services, date: uno('date') || null, zone: uno('zone'), detail: uno('detail'), name: uno('name'), contact: uno('contact'), reference: referencia, page: pagina, attribution: getAttribution(), startedAt: abierto.current, website: uno('website') }) });
      const datos = (await r.json()) as InquiryResponse;
      if (datos.ok) { medir('consulta_enviada'); setFinal({ modo: 'recibida', donde: uno('contact') }); } else setErrores(datos.error.fields ?? { general: datos.error.message });
    } catch { setErrores({ general: 'No pudimos enviarlo. Lo que escribiste sigue acá: probá de nuevo.' }); } finally { setEnviando(false); }
  }

  /** Un error se va apenas deja de ser cierto. */
  const corregir = (e: FormEvent<HTMLFormElement>) => {
    const { name, value } = e.target as HTMLInputElement;
    if (errores[name] && value.trim()) setErrores((x) => Object.fromEntries(Object.entries(x).filter(([n]) => n !== name)));
  };
  const cierre = fecha ? '¿Podés ese día?' : '¿Cómo trabajás y cuánto sale?';
  const error = (n: string) => (errores[n] ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-${n}-error` } : {});
  return (
    <>
    {final && (
      <div className="carta papel form-listo" tabIndex={-1} ref={aviso} data-contacto="">
        {final.modo === 'recibida' ? <><h2 className="titulo titulo-largo alta">Recibimos tu consulta.</h2><p>Jenny te responde a {final.donde}. Hasta que ella te diga que sí, la fecha sigue libre.</p></> : (
          <>
            <h2 className="titulo titulo-largo alta">Falta un paso: enviarlo.</h2>
            <p>{final.modo === 'chat' ? 'El mensaje quedó escrito en el chat con Jenny. Si no se abrió, probá de nuevo o copialo.' : 'Este es tu mensaje. Copialo y mandáselo a Jenny.'}</p>
            <Escrito texto={final.mensaje} />
            <p className="frase-salidas">
              {final.modo === 'chat' && <a className="boton alta" href={final.url}>Abrir WhatsApp</a>}
              {final.modo === 'mensaje' && instagram && <a className="boton alta" href={`https://ig.me/m/${instagram}`}>Abrir Instagram</a>}
              <Copiar texto={final.mensaje} />
            </p>
          </>
        )}
        {final.modo !== 'recibida' && <button type="button" className="enlace" onClick={() => setFinal(null)}>Volver a la consulta</button>}
      </div>
    )}
    {/* La consulta es una carta para completar: el mensaje que le llega a Jenny, escrito con sus huecos. Al enviarla no se
        borra, se esconde: «Volver» la encuentra como estaba.

        Con método y destino: si alguien envía antes de que cargue el JavaScript, el servidor contesta igual y los datos no
        quedan escritos en la dirección de la página. */}
    <form className="carta papel form form-consulta" id={id} hidden={!!final} aria-labelledby={`${id}-titulo`} ref={form} onSubmit={enviar} onInput={corregir} method="post" action="/api/consultas/" noValidate data-contacto="">
      <input type="hidden" name="kind" value="clienta" /><input type="hidden" name="page" value={pagina} />
      <div className="carta-titulo"><Titulo nivel={nivel} id={`${id}-titulo`} texto={titulo} />{bajada && <p className="bajada">{bajada}</p>}</div>
      <div className="carta-hoja">
      <p className="frase-texto">
        <span>Hola Jenny, soy <label className="hueco nombre"><span className="oculto">Tu nombre</span><input name="name" type="text" placeholder="tu nombre" maxLength={60} autoComplete="given-name" {...error('name')} /></label>.</span>
        <span>Te consulto por<span role="group" aria-label="¿Qué necesitás? Podés marcar más de una, o ninguna si todavía no sabés.">{CRAFTS.map((c) => <Fragment key={c}>{' '}<label className="elige"><input type="checkbox" name="services" value={c} defaultChecked={c === servicio} /><span>{NOMBRE[c].toLowerCase()}</span></label></Fragment>)}</span></span>
        {referencia && <span>en la línea de «{referencia}» <button type="button" className="quitar" onClick={() => setReferencia(null)}>quitar</button></span>}
        <span>
          <span className="tramo">para el <label className={fecha ? 'hueco dia' : 'hueco dia vacio'}><span className="oculto">¿Para cuándo? Si todavía no hay fecha, dejalo vacío.</span><input name="date" id={`${id}-fecha`} type="date" aria-describedby={`${id}-aviso`} onInput={(e) => setFecha(e.currentTarget.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* se escribe a mano */ } }} /><span className="pista" aria-hidden="true">día y mes</span></label>,</span>{' '}
          <span className="tramo">en <label className="hueco zona"><span className="oculto">¿En qué zona sería? Barrio o localidad, sin la dirección.</span><input name="zone" type="text" placeholder="barrio o localidad" maxLength={80} /></label>.</span>
        </span>
        <label className="hueco detalle"><span className="oculto">¿Algo más? A qué hora tiene que estar terminado, cuántas personas son o una referencia que te guste.</span><textarea name="detail" rows={1} maxLength={500} placeholder="La hora, cuántas son, una referencia…" /></label>
        <span className="frase-cierre">{cierre}</span>
        {guarda && <span>Respondeme a <label className="hueco contacto"><span className="oculto">¿Por dónde te responde Jenny? Obligatorio.</span><input name="contact" type="text" placeholder="WhatsApp, mail o Instagram" maxLength={160} {...error('contact')} /></label>.</span>}
      </p>
      <p className="aviso" id={`${id}-aviso`} role="status">{fecha && fecha < today() ? 'Esa fecha ya pasó. Revisá el día y el año.' : ''}</p>
      {(['name', 'contact', 'general'] as const).map((n) => errores[n] && <p className="error" id={`${id}-${n}-error`} key={n} role="alert">{errores[n]}</p>)}
      <p className="trampa" aria-hidden="true"><label>No completes este campo <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label></p>
      <div className="frase-pie">
        <button type="submit" className="boton alta" disabled={enviando}>{whatsapp ? 'Escribile por WhatsApp' : guarda ? (enviando ? 'Enviando…' : 'Dejar mi consulta') : 'Armar mi mensaje'}</button>
        <p className="menor">{whatsapp ? 'Lo que quede vacío no aparece. Se abre el chat con el mensaje escrito y lo podés cambiar antes de enviarlo.' : guarda ? <>Hacen falta tu nombre y por dónde responderte. Al enviar aceptás que Jenny guarde estos datos, en servidores de Estados Unidos, para responderte. <a className="enlace" href="/privacidad/">Privacidad</a></> : 'Lo que quede vacío no aparece. Se arma el mensaje y se lo mandás vos.'}</p>
      </div>
      </div>
    </form>
    </>
  );
}
