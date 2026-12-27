import { whatsappUrl } from '@/domain/mensajes';
import type { Site, SiteProject } from '@/domain/sitio';

/** Todo el sitio, en el orden del menú. */
export const MENU = [
  { nombre: 'Trabajos', href: '/portfolio/' },
  { nombre: 'Servicios', href: '/servicios/' },
  { nombre: 'Producciones', href: '/producciones/' },
  { nombre: 'Sobre Jenny', href: '/sobre-jenny/' },
  { nombre: 'Contacto', href: '/contacto/' },
];

/** El menú completo del celular y el pie suman los servicios que tienen página y Jenny quiso mostrar ahí. */
export const menuCompleto = (site: Site) => MENU.flatMap((m) => (m.href === '/servicios/' ? [m, ...site.services.filter((s) => s.path && s.inMenu).map((s) => ({ nombre: s.name, href: s.path! }))] : [m]));

/** El menú escrito como el bloque de créditos de un afiche: una palabra alta y, al lado, en chico, lo que la une con el resto. */
export interface Entrada { nexo: readonly [string, string]; palabra: string; href: string }
const NEXO: Record<string, readonly [string, string]> = {
  '/portfolio/': ['mirá', 'los'], '/servicios/': ['todos', 'los'], '/producciones/': ['para marcas', 'y equipos'], '/sobre-jenny/': ['quién', 'es'], '/contacto/': ['datos', 'y'], '/privacidad/': ['cómo usa', 'tus datos'],
};
/** Lo que no está en la lista es la página de un servicio: la puerta de quien se maquilla para algo suyo. */
export const entrada = ({ nombre, href }: { nombre: string; href: string }): Entrada => ({ nexo: NEXO[href] ?? ['para', 'vos'], palabra: href === '/sobre-jenny/' ? 'Jenny' : nombre, href });
/** Las dos puertas, los trabajos y quién es. Con un solo servicio con página, la puerta es ese; con varios, la lista. */
export function cartel(site: Site): { trabajos: Entrada; paraVos: Entrada; producciones: Entrada; jenny: Entrada } {
  const propios = site.services.filter((s) => s.path && s.inMenu);
  const uno = propios.length === 1 && propios[0]!.name.length <= 14 ? propios[0]! : null;
  const [trabajos, servicios, producciones, jenny] = MENU.map(entrada) as [Entrada, Entrada, Entrada, Entrada];
  return { trabajos, paraVos: uno ? entrada({ nombre: uno.name, href: uno.path! }) : { ...servicios, nexo: ['para', 'vos'] }, producciones, jenny };
}

export interface Accion { href: string; texto: string; wa: boolean }
/** «Escribile», en el menú: por WhatsApp si hay número, con el pedido en Producciones y, si no, con la carta de Contacto. */
export const escribile = (a: Accion): Entrada => ({ nexo: a.wa ? ['por', 'WhatsApp'] : a.href.includes('#pedido') ? ['con', 'el pedido'] : ['con una', 'carta'], palabra: 'Escribile', href: a.href });
/** La acción principal. Sin un WhatsApp cargado no se inventa un número: lleva a la consulta. */
export function escribirle(site: Site, mensaje: string): Accion {
  const { whatsapp } = site.settings.contacto;
  return whatsapp ? { href: whatsappUrl(whatsapp, mensaje), texto: 'Escribile por WhatsApp', wa: true } : { href: '/contacto/', texto: 'Escribile a Jenny', wa: false };
}
export const mensajeGeneral = (pagina: string) => `Hola Jenny, estuve viendo tus trabajos en la web y quiero hacerte una consulta. ¿Qué necesitás saber? (web: ${pagina})`;
export const mensajeTrabajo = (titulo: string, clave: string) => `Hola Jenny, vi «${titulo}» en tu web y me gustaría un maquillaje en esa línea. ¿Qué necesitás saber? (web: ${clave})`;
/** Lo que ofrece la ficha: escribirle, o el pedido con ese trabajo como referencia si es de los que busca una producción. */
export function accionDeTrabajo(site: Site, t: SiteProject): { mensaje: string; accion: Accion } {
  if (t.audience === 'produccion') return { mensaje: `Hola Jenny, vi «${t.title}» en tu web y estoy armando una producción en esa línea.`, accion: { href: `/producciones/?trabajo=${t.key}#pedido`, texto: 'Pedí presupuesto', wa: false } };
  const mensaje = mensajeTrabajo(t.title, t.key);
  return { mensaje, accion: escribirle(site, mensaje) };
}
export const MENSAJE_PRODUCCION = 'Hola Jenny, estoy armando una producción para esta semana y necesito maquillaje. ¿Tenés algún día libre? Te paso fecha, lugar y cantidad de personas. (web: producciones)';
export const instagramUrl = (site: Site) => (site.settings.contacto.instagram ? `https://www.instagram.com/${site.settings.contacto.instagram}/` : null);

/** Párrafos de un texto escrito en el panel: un renglón en blanco los separa. */
export const parrafos = (texto: string | undefined) => (texto ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
