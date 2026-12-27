'use client';
// Todo lo que el sitio hace en el navegador, en un solo lugar. Nada de lo que se ve depende de esto: sin
// JavaScript los enlaces de WhatsApp abren igual, el menú baja al pie y las fotos abren su archivo.
//
//   data-visor="serie"       foto que se abre a pantalla completa
//   data-wa                  enlace a WhatsApp: se le suma el código que permite saber de qué página vino
//   data-abre / data-cierra  el menú, un <dialog>. Escape, Atrás y el botón lo cierran
//   data-barra               acción fija: aparece cuando no hay ningún [data-contacto] a la vista
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { newCode, withCode } from '@/domain/mensajes';
import { ANCLAS_DE_INICIO, trabajoDeAncla } from '@/lib/anclas';
import { captureAttribution } from '@/lib/atribucion';
import { medir, midiendo } from '@/lib/medir';
import { iniciarVisor } from './visor';

/** Abre un <dialog> sumando un paso al historial: el botón Atrás del celular lo cierra en vez de irse. */
export function abrirCapa(dialogo: HTMLDialogElement, origen?: HTMLElement | null) {
  if (dialogo.open) return;
  dialogo.showModal();
  document.documentElement.classList.add('con-capa');
  let conPaso = false;
  try { history.pushState({ ...history.state, capa: dialogo.id }, ''); conPaso = true; } catch { /* un visor sin historial */ }
  const volver = () => { conPaso = false; dialogo.close(); };
  addEventListener('popstate', volver, { once: true });
  dialogo.addEventListener('close', () => {
    removeEventListener('popstate', volver);
    document.documentElement.classList.remove('con-capa');
    if (conPaso && (history.state as { capa?: string } | null)?.capa === dialogo.id) history.back();
    origen?.focus();
  }, { once: true });
}

export function Comportamiento() {
  const ruta = usePathname();

  // Una sola vez: escucha todo el documento, así que sirve para cualquier página.
  useEffect(() => {
    document.documentElement.classList.add('js');
    if (midiendo()) captureAttribution();
    const alTocar = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const abre = t.closest<HTMLElement>('[data-abre]');
      if (abre) {
        const dialogo = document.getElementById(abre.dataset.abre!) as HTMLDialogElement | null;
        if (dialogo) { e.preventDefault(); abrirCapa(dialogo, abre); }
        return;
      }
      if (t.closest('[data-cierra]')) { t.closest('dialog')?.close(); return; }
      const enlace = t.closest<HTMLAnchorElement>('a[href]');
      if (!enlace) return;
      if (enlace.dataset.wa !== undefined && enlace.href.startsWith('https://wa.me/')) {
        if (!midiendo()) { medir('whatsapp_click'); return; }
        const url = new URL(enlace.href);
        const codigo = newCode();
        // El enlace vuelve a su forma original después del toque: el próximo lleva otro código.
        const antes = enlace.href;
        url.searchParams.set('text', withCode(url.searchParams.get('text') ?? '', codigo));
        enlace.href = url.toString().replace(/\+/g, '%20');
        setTimeout(() => { enlace.href = antes; }, 400);
        medir('whatsapp_click', codigo);
      } else if (enlace.protocol === 'mailto:') medir('email_click');
      else if (enlace.hostname.endsWith('instagram.com')) medir('instagram_click');
      else if (enlace.hostname.endsWith('tiktok.com')) medir('tiktok_click');
    };
    // El menú es un enlace al pie, para quien no tiene JavaScript. Con JavaScript abre un diálogo: es un botón y se comporta como tal.
    const alTeclear = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.key === ' ' && t.matches('[data-abre]')) { e.preventDefault(); t.click(); } };
    document.addEventListener('click', alTocar);
    document.addEventListener('keydown', alTeclear);
    return () => { document.removeEventListener('click', alTocar); document.removeEventListener('keydown', alTeclear); };
  }, []);

  // En cada página: el visor y la acción fija.
  useEffect(() => {
    const antes = ruta === '/' ? ANCLAS_DE_INICIO[location.hash] : undefined;
    if (antes) location.replace(antes);
    const viejo = ruta === '/portfolio/' ? trabajoDeAncla(location.hash) : undefined;
    if (viejo && document.querySelector(`a[href="/portfolio/${viejo}/"]`)) location.replace(`/portfolio/${viejo}/`);
    const cerrarVisor = iniciarVisor();
    for (const a of document.querySelectorAll('[data-abre]')) { a.setAttribute('role', 'button'); a.setAttribute('aria-haspopup', 'dialog'); }
    const barra = document.querySelector<HTMLElement>('[data-barra]');
    const aLaVista = new Set<Element>();
    const mirar = barra && new IntersectionObserver((entradas) => {
      for (const x of entradas) if (x.isIntersecting) aLaVista.add(x.target); else aLaVista.delete(x.target);
      barra.classList.toggle('visible', aLaVista.size === 0);
    }, { rootMargin: '0px 0px -8px 0px' });
    const contactos = document.querySelectorAll('[data-contacto], form.form');
    // Donde no hay ninguno, como en Portfolio, la acción está siempre.
    barra?.classList.toggle('visible', contactos.length === 0);
    contactos.forEach((c) => mirar?.observe(c));
    // Las vistas del portfolio las cambia el ancla, sin JavaScript. Esto solo se lo cuenta a los lectores de pantalla.
    const vistas = [...document.querySelectorAll<HTMLAnchorElement>('.vistas a[href^="#"]')];
    const contar = () => { const elegida = vistas.find((a) => a.hash === location.hash) ?? vistas[0]; for (const a of vistas) if (a === elegida) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); };
    contar();
    addEventListener('hashchange', contar);
    return () => { cerrarVisor(); mirar?.disconnect(); removeEventListener('hashchange', contar); };
  }, [ruta]);

  return null;
}
