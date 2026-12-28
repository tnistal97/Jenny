// El visor del showroom: abre cada propuesta en el tamaño real de una pantalla y compara varias a la vez.
// El estado vive en la dirección (#ver-a-inicio-iphone, #comparar-abcd-portfolio-android) para poder mandarla.
import { paginas, pantallas, propuestas } from './catalogo';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const estado = { vista: 'portada', letras: ['a'], pagina: 'inicio', pantalla: matchMedia('(max-width: 48rem)').matches ? 'iphone' : 'escritorio', juntas: true };
const escenario = $('#escenario');

const pagina = () => paginas.find((p) => p.id === estado.pagina) ?? paginas[0]!;
const pantalla = () => pantallas.find((p) => p.id === estado.pantalla) ?? pantallas[0]!;
const propuesta = (l: string) => propuestas.find((p) => p.letra === l) ?? propuestas[0]!;

function leerDireccion() {
  const [vista, letras, pag, pant] = location.hash.slice(1).split('-');
  if (vista === 'ver' || vista === 'comparar') {
    estado.vista = vista;
    estado.letras = [...(letras ?? 'a')].filter((l) => propuestas.some((p) => p.letra === l));
    if (!estado.letras.length) estado.letras = ['a'];
    if (paginas.some((p) => p.id === pag)) estado.pagina = pag!;
    if (pantallas.some((p) => p.id === pant)) estado.pantalla = pant!;
  } else estado.vista = ['evaluacion', 'decision'].includes(vista ?? '') ? vista! : 'portada';
}
function escribirDireccion() {
  const hash = estado.vista === 'ver' || estado.vista === 'comparar' ? `#${estado.vista}-${estado.letras.join('')}-${estado.pagina}-${estado.pantalla}` : `#${estado.vista}`;
  if (location.hash !== hash) { try { history.replaceState(null, '', hash); } catch { location.hash = hash; } }
}

interface Marco { letra: string; caja: HTMLElement; pantallaEl: HTMLElement; iframe: HTMLIFrameElement; archivo: string }
let marcos: Marco[] = [];

function crearMarco(letra: string): Marco {
  const p = propuesta(letra);
  const caja = document.createElement('figure');
  caja.className = 'marco';
  caja.innerHTML = '<figcaption><strong></strong><span></span><a target="_blank" rel="noopener">Abrir sola</a></figcaption><div class="pantalla"><iframe loading="lazy"></iframe></div>';
  caja.querySelector('strong')!.textContent = `${letra.toUpperCase()} · ${p.nombre}`;
  const iframe = caja.querySelector('iframe')!;
  iframe.title = `Propuesta ${letra.toUpperCase()}, ${p.nombre}`;
  return { letra, caja, pantallaEl: caja.querySelector<HTMLElement>('.pantalla')!, iframe, archivo: '' };
}

function dibujar() {
  document.body.dataset.vista = estado.vista;
  for (const b of document.querySelectorAll<HTMLElement>('[data-ir]')) {
    const destino = b.dataset.ir!;
    if (destino === estado.vista) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  const enVisor = estado.vista === 'ver' || estado.vista === 'comparar';
  $('#visor').hidden = !enVisor;
  for (const s of document.querySelectorAll<HTMLElement>('[data-seccion]')) s.hidden = s.dataset.seccion !== estado.vista;
  if (enVisor) {
    const letras = estado.vista === 'ver' ? estado.letras.slice(0, 1) : estado.letras.length > 1 ? estado.letras : ['a', 'b', 'c', 'd'];
    estado.letras = letras;
    if (marcos.map((m) => m.letra).join() !== letras.join()) {
      marcos = letras.map((l) => marcos.find((m) => m.letra === l) ?? crearMarco(l));
      escenario.replaceChildren(...marcos.map((m) => m.caja));
    }
    for (const m of marcos) {
      const destino = `${m.letra}/${pagina().archivo}`;
      m.caja.querySelector('a')!.href = destino;
      m.caja.querySelector('span')!.textContent = propuesta(m.letra).pedido;
      if (m.archivo !== destino) { m.archivo = destino; m.iframe.src = destino; }
    }
    for (const c of document.querySelectorAll<HTMLInputElement>('[name="letra"]')) {
      c.type = estado.vista === 'ver' ? 'radio' : 'checkbox';
      c.checked = letras.includes(c.value);
    }
    $<HTMLSelectElement>('#pagina').value = estado.pagina;
    $<HTMLSelectElement>('#pantalla').value = estado.pantalla;
    $('#juntas').closest('label')!.hidden = estado.vista === 'ver';
    medir();
  }
  escribirDireccion();
}

/** Cada propuesta se dibuja al tamaño real de la pantalla elegida y se achica con una transformación. */
function medir() {
  const { ancho, alto, tipo } = pantalla();
  const chica = matchMedia('(max-width: 48rem)').matches;
  const columnas = estado.vista === 'ver' ? 1 : chica ? (tipo === 'celular' ? 2 : 1) : tipo === 'celular' ? marcos.length : 2;
  escenario.style.setProperty('--columnas', String(columnas));
  const sep = chica ? 12 : 24;
  const { paddingLeft, paddingRight } = getComputedStyle(escenario);
  const lugar = (escenario.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - sep * (columnas - 1)) / columnas;
  const altoLibre = Math.max(420, innerHeight - (chica ? 210 : 190));
  const escala = Math.min(1, lugar / ancho, estado.vista === 'ver' || tipo === 'celular' ? altoLibre / alto : 1);
  for (const m of marcos) {
    m.pantallaEl.style.cssText = `width:${Math.floor(ancho * escala)}px;height:${Math.floor(alto * escala)}px`;
    m.iframe.style.cssText = `width:${ancho}px;height:${alto}px;transform:scale(${escala})`;
    m.caja.dataset.tipo = tipo;
  }
  $('#escala').textContent = `${Math.round(escala * 100)} % del tamaño real`;
}

// Las propuestas avisan dónde están y se les puede pedir que se muevan (ver base.ts): dentro del visor donde
// se publica esto no se puede mirar adentro de un marco.
let manda: Window | null = null;
let libera = 0;
addEventListener('message', (e) => {
  const m = marcos.find((x) => x.iframe.contentWindow === e.source);
  if (!m || typeof e.data !== 'object' || !e.data) return;
  if (e.data.tipo === 'jenny:desplazamiento' && estado.vista === 'comparar' && estado.juntas) {
    if (manda && manda !== e.source) return;
    manda = e.source as Window;
    clearTimeout(libera);
    libera = window.setTimeout(() => { manda = null; }, 180);
    for (const otro of marcos) if (otro !== m) otro.iframe.contentWindow?.postMessage({ tipo: 'jenny:ir', avance: e.data.avance }, '*');
  }
  if (e.data.tipo === 'jenny:pagina' && typeof e.data.archivo === 'string') {
    // Navegaron adentro: el selector acompaña, y al comparar las demás van a la misma página.
    const destino = paginas.find((p) => e.data.archivo === p.archivo);
    m.archivo = `${m.letra}/${e.data.archivo}`;
    if (destino && destino.id !== estado.pagina) { estado.pagina = destino.id; dibujar(); }
  }
});

document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ir]');
  if (!b) return;
  e.preventDefault();
  estado.vista = b.dataset.ir!;
  if (b.dataset.letra) estado.letras = [b.dataset.letra];
  if (b.dataset.pantalla) estado.pantalla = b.dataset.pantalla;
  if (estado.vista === 'comparar') estado.letras = ['a', 'b', 'c', 'd'];
  dibujar();
  scrollTo(0, 0);
});
document.addEventListener('change', (e) => {
  const c = e.target as HTMLInputElement;
  if (c.name === 'letra') {
    const elegidas = [...document.querySelectorAll<HTMLInputElement>('[name="letra"]:checked')].map((x) => x.value);
    if (estado.vista === 'comparar' && elegidas.length < 2) { c.checked = true; return; }
    estado.letras = estado.vista === 'ver' ? [c.value] : elegidas;
  }
  if (c.id === 'pagina') estado.pagina = c.value;
  if (c.id === 'pantalla') estado.pantalla = c.value;
  if (c.id === 'juntas') estado.juntas = c.checked;
  dibujar();
});
addEventListener('resize', () => { if (!$('#visor').hidden) medir(); });
addEventListener('hashchange', () => { leerDireccion(); dibujar(); });
leerDireccion();
dibujar();
