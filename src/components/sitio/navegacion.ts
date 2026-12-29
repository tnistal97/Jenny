import { whatsappUrl } from '@/domain/mensajes';
import type { Site, SiteProject } from '@/domain/sitio';

/** El menú de la versión original. Las que llevan ancla son partes de Inicio. */
export const MENU = [
  { nombre: 'Inicio', href: '/' },
  { nombre: 'Trabajos', href: '/#portfolio' },
  { nombre: 'Sobre mí', href: '/#sobre-mi' },
  { nombre: 'Servicios', href: '/#servicios' },
  { nombre: 'Portfolio', href: '/portfolio/' },
  { nombre: 'Instagram', href: '/#instagram' },
  { nombre: 'Contacto', href: '/contacto/' },
];
/** En el pie van, además, las páginas que no están en el menú; «Sobre mí» lleva a la suya. */
export const PIE = [...MENU.map((x) => (x.nombre === 'Sobre mí' ? { ...x, href: '/sobre-jenny/' } : x)), { nombre: 'Producciones', href: '/producciones/' }, { nombre: 'Privacidad', href: '/privacidad/' }];

/** A dónde lleva cada servicio: su página, la de producciones o su lugar en la lista. */
export const rutaDeServicio = (s: { key: string; path: string | null }) => (s.key === 'producciones' ? '/producciones/' : (s.path ?? `/servicios/#${s.key}`));

export interface Accion { href: string; texto: string; wa: boolean }
/** La acción principal. Sin un WhatsApp cargado no se inventa un número: lleva al formulario, que ya sabe qué trabajo o qué servicio miraba. */
export function escribirle(site: Site, mensaje: string, desde: { trabajo?: string; servicio?: string } = {}): Accion {
  const { whatsapp } = site.settings.contacto;
  const de = new URLSearchParams(desde).toString();
  return whatsapp ? { href: whatsappUrl(whatsapp, mensaje), texto: 'Escribime', wa: true } : { href: `/contacto/${de && `?${de}`}`, texto: 'Escribime', wa: false };
}
export const mensajeGeneral = (pagina: string) => `Hola Jenny! Vi tu web y quería consultar por un turno. ¿Tenés disponibilidad? (web: ${pagina})`;
export const mensajeTrabajo = (titulo: string, clave: string) => `¡Hola Jenny! Vi «${titulo}» en tu portfolio y quería consultar por un maquillaje similar. ¿Tenés disponibilidad? (web: ${clave})`;
/** Lo que ofrece la ficha de un trabajo. En uno hecho para una producción, además, el pedido de presupuesto con ese trabajo como referencia. */
export const accionDeTrabajo = (site: Site, t: SiteProject): { accion: Accion; pedido: string | null } => ({
  accion: escribirle(site, mensajeTrabajo(t.title, t.key), { trabajo: t.key }),
  pedido: t.audience === 'produccion' ? `/producciones/?trabajo=${t.key}#pedido` : null,
});
export const MENSAJE_PRODUCCION = 'Hola Jenny! Vi tu web y estoy armando una producción. ¿Tenés disponibilidad? Te paso fecha, lugar y cantidad de personas. (web: producciones)';
export const instagramUrl = (site: Site) => (site.settings.contacto.instagram ? `https://www.instagram.com/${site.settings.contacto.instagram}/` : null);

/** Párrafos de un texto escrito en el panel: un renglón en blanco los separa. */
export const parrafos = (texto: string | undefined) => (texto ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
/** Una lista escrita en el panel, de a uno por renglón. */
export const renglones = (texto: string | undefined) => (texto ?? '').split('\n').map((p) => p.trim()).filter(Boolean);
/** «Dewy: glow skin» → ['Dewy', 'glow skin']. El primer dos puntos separa. */
export const enDos = (renglon: string): [string, string] => { const i = renglon.indexOf(':'); return i < 0 ? [renglon, ''] : [renglon.slice(0, i).trim(), renglon.slice(i + 1).trim()]; };
/** Lo que está entre asteriscos va en cursiva: «mi *firma.*» */
export const conCursiva = (texto: string) => texto.split(/\*([^*]+)\*/).map((t, i) => ({ texto: t, cursiva: i % 2 === 1 })).filter((t) => t.texto);
