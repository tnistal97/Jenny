// Comportamiento común de las propuestas. Se activa con atributos y nada de lo que se ve depende de esto:
// sin JavaScript, los botones de contacto llevan a la página de contacto, el menú baja al pie y las fotos
// abren su archivo.
//
//   data-visor="serie"          foto que se abre a pantalla completa (la arma FotoVisor.astro)
//   data-wa="mensaje"           enlace que abre WhatsApp con ese mensaje
//   data-abre="id"              abre el <dialog id="…"> (menú). Escape, Atrás y [data-cierra] lo cierran
//   data-form="consulta|pedido" formularios comunes (Consulta.astro y Pedido.astro)
//   data-barra                  acción fija: aparece cuando no hay ningún [data-contacto] a la vista
import { armarConsulta, armarPedido, codigo, enumerar, TIPOS_DE_PRODUCCION } from './mensajes';
import { iniciarVisor } from './visor';

const raiz = document.documentElement;
raiz.classList.add('js');
const todos = <T extends Element>(selector: string, en: ParentNode = document) => [...en.querySelectorAll<T>(selector)];

// ───────────────────────── capas: menú y hoja de demostración ─────────────────────────

/** Abre un <dialog> sumando un paso al historial: el botón Atrás del celular lo cierra en vez de irse. */
function abrirCapa(dialogo: HTMLDialogElement, origen?: HTMLElement | null) {
  if (dialogo.open) return;
  dialogo.showModal();
  raiz.classList.add('con-capa');
  let conPaso = false;
  try { history.pushState({ capa: dialogo.id }, ''); conPaso = true; } catch { /* un visor sin historial */ }
  const volver = () => { conPaso = false; dialogo.close(); };
  addEventListener('popstate', volver, { once: true });
  dialogo.addEventListener('close', () => {
    removeEventListener('popstate', volver);
    raiz.classList.toggle('con-capa', !!document.querySelector('dialog[open]'));
    if (conPaso && (history.state as { capa?: string } | null)?.capa === dialogo.id) history.back();
    origen?.focus();
  }, { once: true });
}
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const boton = t.closest<HTMLElement>('[data-abre]');
  if (boton) {
    const dialogo = document.getElementById(boton.dataset.abre!) as HTMLDialogElement | null;
    if (dialogo) { e.preventDefault(); abrirCapa(dialogo, boton); }
    return;
  }
  const cierra = t.closest<HTMLElement>('[data-cierra]');
  if (cierra) cierra.closest('dialog')?.close();
  else if (t instanceof HTMLDialogElement && t.dataset.fondoCierra !== undefined) t.close();
});

/**
 * «Así le llega a Jenny»: en las propuestas no hay un número cargado, y no se inventa uno. Se muestra el
 * mensaje que se abriría en WhatsApp.
 */
let hoja: HTMLDialogElement | undefined;
function mostrarMensaje(mensaje: string, origen?: HTMLElement | null) {
  hoja ??= (() => {
    const d = document.createElement('dialog');
    d.className = 'hoja';
    d.id = 'hoja-de-mensaje';
    d.dataset.fondoCierra = '';
    d.setAttribute('aria-labelledby', 'hoja-titulo');
    d.innerHTML = `
      <p class="hoja-rotulo">Demostración: falta el WhatsApp de Jenny</p>
      <h2 id="hoja-titulo">Así le llega a Jenny</h2>
      <blockquote></blockquote>
      <div class="hoja-acciones"><button type="button" class="boton" data-copiar>Copiar el mensaje</button><button type="button" data-cierra>Cerrar</button></div>
      <p class="hoja-estado" role="status"></p>`;
    d.querySelector('[data-copiar]')!.addEventListener('click', async () => {
      const estado = d.querySelector('.hoja-estado')!;
      try { await navigator.clipboard.writeText(d.querySelector('blockquote')!.textContent ?? ''); estado.textContent = 'Copiado.'; }
      catch { estado.textContent = 'No se pudo copiar. Mantené apretado el texto para seleccionarlo.'; }
    });
    document.body.append(d);
    return d;
  })();
  hoja.querySelector('blockquote')!.textContent = mensaje;
  hoja.querySelector('.hoja-estado')!.textContent = '';
  abrirCapa(hoja, origen);
}
for (const a of todos<HTMLAnchorElement>('a[data-wa]')) {
  a.addEventListener('click', (e) => { e.preventDefault(); mostrarMensaje(a.dataset.wa!, a); });
}

// ───────────────────────── formularios ─────────────────────────

const datosDe = (form: HTMLFormElement) => {
  const d = new FormData(form);
  return { uno: (n: string) => String(d.get(n) ?? '').trim(), varios: (n: string) => d.getAll(n).map(String) };
};
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());

for (const form of todos<HTMLFormElement>('form[data-form="consulta"]')) {
  // Cada propuesta puede escribir su propio formulario con estos mismos nombres: ningún campo es imprescindible.
  const fecha = form.querySelector<HTMLInputElement>('[name="fecha"]');
  const aviso = form.querySelector('.aviso');
  fecha?.addEventListener('change', () => { if (aviso) aviso.textContent = fecha.value && fecha.value < hoy() ? 'Esa fecha ya pasó. Revisá el día y el año.' : ''; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const { uno, varios } = datosDe(form);
    mostrarMensaje(armarConsulta(
      { servicios: varios('servicio'), fecha: uno('fecha'), zona: uno('zona'), detalle: uno('detalle'), nombre: uno('nombre'), referencia: form.dataset.referencia || undefined },
      form.dataset.pagina ?? 'contacto', codigo(),
    ), form.querySelector<HTMLElement>('[type="submit"]'));
  });
}

for (const form of todos<HTMLFormElement>('form[data-form="pedido"]')) {
  // Quien viene de un trabajo («producciones.html?trabajo=Lila metalizado#pedido») lo lleva como referencia, y lo ve antes de enviar.
  const visto = new URLSearchParams(location.search).get('trabajo')?.slice(0, 90);
  if (visto) {
    form.dataset.referencia = visto;
    form.prepend(Object.assign(document.createElement('p'), { className: 'form-referencia', textContent: `Referencia: ${visto}` }));
  }
  const campo = (n: string) => form.querySelector<HTMLInputElement>(`[name="${n}"]`)!;
  const marcar = (n: string, texto: string) => {
    const error = form.querySelector(`#${form.id}-${n}-error`);
    if (error) error.textContent = texto;
    for (const c of todos<HTMLInputElement>(`[name="${n}"]`, form)) { if (texto) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid'); }
  };
  const revisar = (): Array<[string, string]> => {
    const { uno, varios } = datosDe(form);
    const faltan: Array<[string, string]> = [];
    if (!uno('tipo')) faltan.push(['tipo', 'Elegí el tipo de producción. Si no está en la lista, marcá Otra.']);
    if (!varios('servicio').length) faltan.push(['servicio', 'Marcá al menos un servicio.']);
    if (uno('personas') && !/^[1-9]\d?$/.test(uno('personas'))) faltan.push(['personas', 'Escribí un número entre 1 y 99.']);
    if (!uno('adefinir') && !uno('fecha')) faltan.push(['fecha', 'Elegí la fecha o marcá Todavía no está definida.']);
    else if (!uno('adefinir') && uno('fecha') < hoy()) faltan.push(['fecha', 'Esa fecha ya pasó. Revisá el día y el año.']);
    if (!uno('nombre')) faltan.push(['nombre', 'Escribí tu nombre.']);
    const [email, whatsapp] = [uno('email'), uno('whatsapp')];
    if (!email && !whatsapp) faltan.push(['email', 'Dejá un email o un WhatsApp para que Jenny te pueda responder.']);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) faltan.push(['email', 'Al email le falta una parte: tiene que quedar como nombre@estudio.com.']);
    if (whatsapp && whatsapp.replace(/\D/g, '').length < 8) faltan.push(['whatsapp', 'Revisá el número, con código de área: 11 2233-4455.']);
    return faltan;
  };
  campo('adefinir').addEventListener('change', () => { campo('fecha').disabled = campo('adefinir').checked; if (campo('adefinir').checked) marcar('fecha', ''); });
  // Un error se retira apenas se corrige, pero ninguno aparece antes de enviar.
  // También si se corrigió en otro campo: un WhatsApp resuelve la falta de email.
  form.addEventListener('input', () => {
    const siguen = new Set(revisar().map(([n]) => n));
    for (const c of todos<HTMLInputElement>('[aria-invalid]', form)) if (!siguen.has(c.name)) marcar(c.name, '');
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const resumen = form.querySelector<HTMLElement>('.form-errores')!;
    const faltan = revisar();
    for (const n of ['tipo', 'servicio', 'personas', 'fecha', 'nombre', 'email', 'whatsapp']) marcar(n, faltan.find(([x]) => x === n)?.[1] ?? '');
    if (faltan.length > 1) {
      resumen.innerHTML = `<p><strong>Faltan ${faltan.length} datos.</strong></p><ul>${faltan.map(([n, t]) => `<li><a href="#${campo(n).id || form.id}" data-ir="${n}">${t}</a></li>`).join('')}</ul>`;
      resumen.hidden = false;
      resumen.focus();
    } else resumen.hidden = true;
    if (faltan.length === 1) campo(faltan[0]![0]).focus();
    if (faltan.length) return;

    const { uno, varios } = datosDe(form);
    const ref = codigo();
    const tipo = TIPOS_DE_PRODUCCION.find((t) => t.id === uno('tipo'))!;
    const pedido = {
      tipo: tipo.id, servicios: varios('servicio'), personas: uno('personas'), fecha: uno('fecha'), fechaADefinir: !!uno('adefinir'), duracion: uno('duracion'),
      lugar: uno('lugar'), nombre: uno('nombre'), empresa: uno('empresa'), email: uno('email'), whatsapp: uno('whatsapp'), detalle: uno('detalle'), referencia: form.dataset.referencia,
    };
    const renglones: Array<[string, string]> = [
      ['Producción', tipo.nombre], ['Fecha', pedido.fechaADefinir ? 'A definir' : pedido.fecha.split('-').reverse().join('/')], ['Lugar', pedido.lugar],
      ['Personas', pedido.personas], ['Servicios', enumerar(pedido.servicios)], ['Duración', pedido.duracion], ['Referencia', pedido.referencia ?? ''],
    ].filter((r): r is [string, string] => !!r[1]);
    const listo = form.querySelector<HTMLElement>('.form-listo')!;
    listo.replaceChildren();
    const crear = (etiqueta: string, texto: string, clase = '') => Object.assign(document.createElement(etiqueta), { textContent: texto, className: clase });
    const lista = document.createElement('dl');
    for (const [k, v] of renglones) lista.append(crear('dt', k), crear('dd', v));
    const avisar = crear('button', 'Avisarle también por WhatsApp', 'boton') as HTMLButtonElement;
    avisar.type = 'button';
    avisar.addEventListener('click', () => mostrarMensaje(armarPedido(pedido, ref), avisar));
    listo.append(
      crear('p', 'Demostración: en esta propuesta el pedido no se envía ni se guarda', 'hoja-rotulo'),
      crear('h2', 'Recibimos tu pedido.'),
      crear('p', `Es el P-${ref}. Jenny te responde a ${pedido.email || pedido.whatsapp}. Hasta que ella te diga que sí, la fecha sigue libre.`),
      lista, avisar,
    );
    listo.hidden = false;
    form.classList.add('enviado');
    listo.focus();
  });
  form.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-ir]');
    if (a) { e.preventDefault(); campo(a.dataset.ir!).focus(); }
  });
}

// ───────────────────────── acción fija y visor ─────────────────────────

const barra = document.querySelector<HTMLElement>('[data-barra]');
if (barra) {
  const aLaVista = new Set<Element>();
  const mirar = new IntersectionObserver((entradas) => {
    for (const x of entradas) if (x.isIntersecting) aLaVista.add(x.target); else aLaVista.delete(x.target);
    barra.classList.toggle('visible', aLaVista.size === 0);
  }, { rootMargin: '0px 0px -8px 0px' });
  const contactos = todos('[data-contacto], form.form');
  // Donde no hay ninguno, como en un portfolio, la acción está siempre.
  barra.classList.toggle('visible', contactos.length === 0);
  contactos.forEach((c) => mirar.observe(c));
}
iniciarVisor();

// ───────────────────────── dentro del showroom ─────────────────────────

// El showroom muestra las propuestas en marcos y las recorre juntas. Se hablan por mensajes: no hace falta que
// compartan dirección. Fuera de un marco, nada de esto corre.
if (window.parent !== window) {
  const archivo = location.pathname.match(/\/[abcd]\/(.+)$/)?.[1] ?? '';
  const avisar = (mensaje: Record<string, unknown>) => window.parent.postMessage(mensaje, '*');
  avisar({ tipo: 'jenny:pagina', archivo });
  let guiada = 0;
  addEventListener('message', (e: MessageEvent<{ tipo?: string; avance?: number }>) => {
    if (e.source !== window.parent || e.data?.tipo !== 'jenny:ir' || typeof e.data.avance !== 'number') return;
    guiada = performance.now();
    scrollTo({ top: e.data.avance * (raiz.scrollHeight - innerHeight), behavior: 'instant' });
  });
  addEventListener('scroll', () => {
    if (performance.now() - guiada < 120) return;
    avisar({ tipo: 'jenny:desplazamiento', avance: scrollY / Math.max(1, raiz.scrollHeight - innerHeight) });
  }, { passive: true });
}
