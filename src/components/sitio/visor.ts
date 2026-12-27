// Visor de fotos a pantalla completa. Sin dependencias: lo usan las propuestas y el sitio definitivo.
//
// Cada disparador es un enlace común a la foto grande, así que sin JavaScript la foto se abre igual:
//
//   <a href="/fotos/f03-completa-2000.webp" data-visor="proyecto"
//      data-srcset="… 800w, … 2000w" data-ancho="2730" data-alto="1820"
//      data-epigrafe="…" data-credito="…">…<img alt="…">…</a>
//
// Los que comparten el valor de `data-visor` forman una serie. El aspecto se define por CSS sobre
// `.visor` (ver visor.pcss); acá solo vive el comportamiento: gestos nativos, teclado, foco, acercar y
// botón Atrás del celular.

interface Foto {
  disparador: HTMLAnchorElement;
  src: string;
  srcset: string;
  ancho: number;
  alto: number;
  alt: string;
  epigrafe: string;
  credito: string;
}

const PASO = 'visor-de-fotos';
const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function iniciarVisor(raiz: ParentNode = document): () => void {
  const disparadores = [...raiz.querySelectorAll<HTMLAnchorElement>('a[data-visor]')];
  if (!disparadores.length || typeof HTMLDialogElement === 'undefined') return () => {};

  const dialogo = document.createElement('dialog');
  dialogo.className = 'visor';
  dialogo.setAttribute('aria-label', 'Fotos a pantalla completa');
  dialogo.innerHTML = `
    <div class="visor-barra">
      <p class="visor-cuenta" aria-hidden="true"></p>
      <p class="visor-dicho oculto" aria-live="polite"></p>
      <button type="button" class="visor-acercar" aria-pressed="false">Acercar</button>
      <button type="button" class="visor-cerrar">Cerrar</button>
    </div>
    <div class="visor-pista" tabindex="-1"></div>
    <div class="visor-pasos">
      <button type="button" class="visor-anterior" aria-label="Foto anterior"><span aria-hidden="true">←</span></button>
      <button type="button" class="visor-siguiente" aria-label="Foto siguiente"><span aria-hidden="true">→</span></button>
    </div>`;
  const pieza = <T extends HTMLElement>(clase: string) => dialogo.querySelector<T>(`.${clase}`)!;
  const pista = pieza('visor-pista');
  const cuenta = pieza('visor-cuenta');
  const dicho = pieza('visor-dicho');
  const acercar = pieza<HTMLButtonElement>('visor-acercar');
  const anterior = pieza<HTMLButtonElement>('visor-anterior');
  const siguiente = pieza<HTMLButtonElement>('visor-siguiente');
  document.body.append(dialogo);

  let fotos: Foto[] = [];
  let actual = 0;
  let origen: HTMLElement | null = null;
  let enHistorial = false;

  const cuadros = () => [...pista.children] as HTMLElement[];

  function leer(a: HTMLAnchorElement): Foto {
    return {
      disparador: a,
      src: a.href,
      srcset: a.dataset.srcset ?? '',
      ancho: Number(a.dataset.ancho) || 0,
      alto: Number(a.dataset.alto) || 0,
      alt: a.dataset.alt ?? a.querySelector('img')?.alt ?? '',
      epigrafe: a.dataset.epigrafe ?? '',
      credito: a.dataset.credito ?? '',
    };
  }

  function dibujar() {
    pista.replaceChildren(
      ...fotos.map((f, i) => {
        const figura = document.createElement('figure');
        figura.className = 'visor-cuadro';
        const marco = document.createElement('div');
        marco.className = 'visor-marco';
        marco.tabIndex = -1; // Safari no le da el foco a un elemento común, y acercada se recorre con las flechas.
        const img = document.createElement('img');
        img.alt = f.alt;
        if (f.ancho) img.width = f.ancho;
        if (f.alto) img.height = f.alto;
        img.decoding = 'async';
        // Solo se baja la foto elegida y sus vecinas: el resto, cuando se acercan a la pantalla.
        img.loading = Math.abs(i - actual) <= 1 ? 'eager' : 'lazy';
        // Nunca más ancha que su archivo: un acercamiento chico se ve nítido y chico, no grande y blando.
        img.sizes = f.ancho && f.alto ? `min(100vw, calc(${(f.ancho / f.alto).toFixed(4)} * 86vh), ${f.ancho}px)` : '100vw';
        if (f.srcset) img.srcset = f.srcset;
        img.src = f.src;
        img.addEventListener('dblclick', (e) => alternarAcercar(e));
        marco.append(img);
        figura.append(marco);
        if (f.epigrafe || f.credito) {
          const pie = document.createElement('figcaption');
          if (f.epigrafe) pie.append(Object.assign(document.createElement('span'), { className: 'visor-epigrafe', textContent: f.epigrafe }));
          if (f.credito) pie.append(Object.assign(document.createElement('span'), { className: 'visor-credito', textContent: f.credito }));
          figura.append(pie);
        }
        return figura;
      }),
    );
  }

  function marcar(i: number) {
    actual = i;
    cuenta.textContent = fotos.length > 1 ? `${i + 1} de ${fotos.length}` : '';
    dicho.textContent = [cuenta.textContent, fotos[i]?.alt].filter(Boolean).join('. ');
    const [primera, ultima] = [i === 0, i === fotos.length - 1];
    // Un botón que se apaga pierde el foco, y con él las flechas del teclado: antes pasa al otro.
    if (ultima && !primera && document.activeElement === siguiente) { anterior.disabled = false; anterior.focus(); }
    if (primera && !ultima && document.activeElement === anterior) { siguiente.disabled = false; siguiente.focus(); }
    anterior.disabled = primera;
    siguiente.disabled = ultima;
    dialogo.classList.toggle('visor-unica', fotos.length < 2);
    cuadros().forEach((c, n) => c.toggleAttribute('inert', n !== i));
  }

  function irA(i: number, suave = true) {
    const destino = Math.max(0, Math.min(fotos.length - 1, i));
    alejar();
    marcar(destino);
    pista.scrollTo({ left: destino * pista.clientWidth, behavior: suave && !sinMovimiento() ? 'smooth' : 'auto' });
  }

  function alejar() {
    dialogo.classList.remove('visor-cerca');
    acercar.setAttribute('aria-pressed', 'false');
    acercar.textContent = 'Acercar';
    cuadros().forEach((c) => c.querySelector('img')?.style.removeProperty('width'));
  }

  /** Muestra la foto a su tamaño real (o al doble de la pantalla, lo que sea menor) y deja recorrerla. */
  function alternarAcercar(evento?: MouseEvent) {
    if (dialogo.classList.contains('visor-cerca')) return alejar();
    const marco = cuadros()[actual]?.querySelector<HTMLElement>('.visor-marco');
    const img = marco?.querySelector('img');
    if (!marco || !img) return;
    const caja = img.getBoundingClientRect();
    // Punto que queda en el centro: donde se tocó o, con el botón, el tercio superior, donde está la cara.
    const px = evento ? (evento.clientX - caja.left) / caja.width : 0.5;
    const py = evento ? (evento.clientY - caja.top) / caja.height : 0.36;
    const natural = fotos[actual]!.ancho || caja.width * 2;
    const ancho = Math.max(caja.width * 1.6, Math.min(natural / Math.min(devicePixelRatio, 1.5), caja.width * 3.2));
    dialogo.classList.add('visor-cerca');
    img.style.width = `${Math.round(ancho)}px`;
    acercar.setAttribute('aria-pressed', 'true');
    acercar.textContent = 'Alejar';
    const alto = ancho * (caja.height / caja.width);
    marco.scrollTo(ancho * px - marco.clientWidth / 2, alto * py - marco.clientHeight / 2);
    marco.focus?.();
  }

  function abrir(a: HTMLAnchorElement) {
    // La misma foto puede tener más de un disparador en la página: en el visor va una sola vez.
    const deLaSerie = disparadores.filter((d) => d.dataset.visor === a.dataset.visor);
    const serie = deLaSerie.filter((d, i) => deLaSerie.findIndex((x) => x.href === d.href) === i);
    fotos = serie.map(leer);
    origen = a;
    actual = Math.max(0, serie.findIndex((d) => d.href === a.href));
    dibujar();
    dialogo.showModal();
    document.documentElement.classList.add('con-visor');
    marcar(actual);
    pista.scrollTo({ left: actual * pista.clientWidth, behavior: 'auto' });
    // El botón Atrás del celular cierra el visor en lugar de salir de la página.
    try {
      history.pushState({ [PASO]: true }, '');
      enHistorial = true;
    } catch {
      enHistorial = false;
    }
  }

  function cerrar() {
    if (dialogo.open) dialogo.close();
  }

  function alCerrar() {
    document.documentElement.classList.remove('con-visor');
    alejar();
    // Quien recorrió varias fotos vuelve a la última que miró, no a la primera que tocó.
    const foto = fotos[actual];
    (origen && foto?.src === (origen as HTMLAnchorElement).href ? origen : foto?.disparador ?? origen)?.focus({ preventScroll: false });
    pista.replaceChildren();
    if (enHistorial) {
      enHistorial = false;
      if ((history.state as Record<string, unknown> | null)?.[PASO]) history.back();
    }
  }

  const escuchas = new AbortController();
  const { signal } = escuchas;
  for (const a of disparadores) {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      abrir(a);
    }, { signal });
  }
  pieza('visor-cerrar').addEventListener('click', cerrar);
  acercar.addEventListener('click', () => alternarAcercar());
  anterior.addEventListener('click', () => irA(actual - 1));
  siguiente.addEventListener('click', () => irA(actual + 1));
  dialogo.addEventListener('close', alCerrar);
  dialogo.addEventListener('click', (e) => {
    // Tocar el fondo cierra; tocar la foto, no.
    const t = e.target as HTMLElement;
    if (t === dialogo || t.classList.contains('visor-marco') && !dialogo.classList.contains('visor-cerca')) cerrar();
  });
  dialogo.addEventListener('keydown', (e) => {
    if (dialogo.classList.contains('visor-cerca') && e.key.startsWith('Arrow')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); irA(actual + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); irA(actual - 1); }
    if (e.key === 'Home') { e.preventDefault(); irA(0); }
    if (e.key === 'End') { e.preventDefault(); irA(fotos.length - 1); }
  });
  // El gesto lateral es el desplazamiento propio del navegador: acá solo se sigue en qué foto quedó.
  let espera = 0;
  pista.addEventListener('scroll', () => {
    clearTimeout(espera);
    espera = window.setTimeout(() => {
      if (!dialogo.open || !pista.clientWidth) return;
      const i = Math.round(pista.scrollLeft / pista.clientWidth);
      if (i !== actual && fotos[i]) { alejar(); marcar(i); }
    }, 90);
  }, { passive: true });
  addEventListener('resize', () => dialogo.open && irA(actual, false), { signal });
  addEventListener('popstate', () => {
    if (!dialogo.open) return;
    enHistorial = false;
    cerrar();
  }, { signal });

  return () => {
    escuchas.abort();
    cerrar();
    dialogo.remove();
  };
}
