// La consulta viaja con la visita: el día que se elige en la portada sigue puesto en la barra, en el cierre y en la
// página siguiente. Se guarda en la sesión del navegador y en ningún otro lado.
import { enumerar } from '@base/mensajes';

type Datos = Record<string, string | string[]>;
const CLAVE = 'jenny-d-consulta';
const leer = (): Datos => { try { return JSON.parse(sessionStorage.getItem(CLAVE) ?? '{}'); } catch { return {}; } };
const guardar = (d: Datos) => { try { sessionStorage.setItem(CLAVE, JSON.stringify(d)); } catch { /* visor sin almacenamiento */ } };

const formularios = [...document.querySelectorAll<HTMLFormElement>('form[data-form="consulta"]')];
let datos = leer();

// ── La fecha, escrita con nuestra letra ──
const legible = (iso: string) => {
  const f = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(f.getTime())) return '';
  const lejos = Math.abs(f.getTime() - Date.now()) > 330 * 864e5;
  const partes = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'long', ...(lejos && { year: 'numeric' }), timeZone: 'UTC' }).formatToParts(f);
  const p = (t: string) => partes.find((x) => x.type === t)?.value.replace('.', '') ?? '';
  return `${p('weekday').replace(/^./, (l) => l.toUpperCase())} ${p('day')} de ${p('month')}${lejos ? ` de ${p('year')}` : ''}`;
};
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
let conTeclado = false;
addEventListener('keydown', (e) => { conTeclado = e.key === 'Tab'; }, true);
addEventListener('pointerdown', () => { conTeclado = false; }, true);

function pintar(campo: Element) {
  const input = campo.querySelector('input')!;
  const lectura = campo.querySelector<HTMLElement>('.lectura')!;
  lectura.textContent = (input.value && legible(input.value)) || lectura.dataset.vacio!;
  campo.classList.toggle('con-dia', !!input.value);
}
for (const input of document.querySelectorAll<HTMLInputElement>('form[data-form="pedido"] input[type="date"]')) {
  const caja = Object.assign(document.createElement('span'), { className: 'fecha fecha-suelta' });
  const lectura = Object.assign(document.createElement('span'), { className: 'lectura' });
  lectura.setAttribute('aria-hidden', 'true');
  lectura.dataset.vacio = 'Elegí la fecha';
  if (!input.value && typeof datos.fecha === 'string') input.value = datos.fecha;
  input.replaceWith(caja);
  caja.append(lectura, input);
  pintar(caja);
}
for (const campo of document.querySelectorAll('.fecha')) {
  const input = campo.querySelector('input')!;
  input.min = hoy;
  input.max = `${Number(hoy.slice(0, 4)) + 3}-12-31`; // sin tope, el año acepta seis cifras
  input.addEventListener('focus', () => campo.classList.toggle('a-mano', conTeclado));
  input.addEventListener('blur', () => campo.classList.remove('a-mano'));
  input.addEventListener('input', () => pintar(campo));
}

// ── Lo mismo en todos los formularios de la página ──
type Campo = HTMLInputElement | HTMLTextAreaElement;
const camposDe = (form: HTMLFormElement) => [...form.querySelectorAll<Campo>('input[name], textarea[name]')];
const esOpcion = (c: Campo): c is HTMLInputElement => c.type === 'checkbox' || c.type === 'radio';
function volcar(form: HTMLFormElement, alCargar = false) {
  for (const c of camposDe(form)) {
    const valor = datos[c.name];
    if (valor === undefined) continue;
    // Al llegar a la página de un servicio, ese servicio ya viene marcado.
    if (esOpcion(c)) c.checked = valor.includes(c.value) || (alCargar && c.defaultChecked);
    else if (typeof valor === 'string') c.value = valor;
  }
  form.querySelectorAll('.fecha').forEach(pintar);
}
for (const form of formularios) {
  volcar(form, true);
  form.addEventListener('input', (e) => {
    const c = e.target as Campo;
    if (!c.name) return;
    datos[c.name] = c.type === 'checkbox' ? camposDe(form).filter((x) => x.name === c.name && (x as HTMLInputElement).checked).map((x) => x.value) : c.value;
    guardar(datos);
    formularios.filter((f) => f !== form).forEach((f) => volcar(f));
  });
  // La luz que elige viaja dentro del mensaje, como una frase más.
  form.addEventListener('formdata', (e) => {
    const luces = Array.isArray(datos.luz) ? datos.luz : [];
    if (luces.length) e.formData.set('detalle', [`Me van a ver ${enumerar(luces)}`, String(e.formData.get('detalle') ?? '').trim()].filter(Boolean).join('. '));
  });
}
// ── El cierre toma la última luz que se elige ──
for (const cierre of document.querySelectorAll<HTMLElement>('.cierre')) {
  const luz = cierre.querySelector<HTMLElement>('.cierre-luz')!;
  const elegidas = () => [...cierre.querySelectorAll<HTMLInputElement>('[name="luz"]:checked')];
  cierre.dataset.luz = elegidas().at(-1)?.dataset.pone ?? '';
  cierre.addEventListener('change', (e) => {
    const c = e.target as HTMLInputElement;
    if (c.name !== 'luz') return;
    cierre.dataset.luz = (c.checked ? c : elegidas().at(-1))?.dataset.pone ?? '';
    luz.classList.remove('cambia');
    void luz.offsetWidth; // reinicia la animación
    luz.classList.add('cambia');
  });
}
// Al volver con Atrás, la página puede salir de la memoria con datos viejos.
addEventListener('pageshow', (e) => { if (e.persisted) { datos = leer(); formularios.forEach((f) => volcar(f)); } });
