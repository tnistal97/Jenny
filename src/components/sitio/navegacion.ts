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
/** El menú entero, ya escrito. Lo que no tiene página propia se nombra junto a Servicios: quien busca cejas las tiene que encontrar. */
export function entradas(site: Site): Entrada[] {
  const sinPagina = site.services.filter((s) => !s.path).map((s) => s.name.toLowerCase());
  return menuCompleto(site).map(entrada).map((e) => (e.href === '/servicios/' && sinPagina.length === 2 && sinPagina.every((n) => n.length <= 12) ? { ...e, nexo: [sinPagina[0]!, `y ${sinPagina[1]}`] } : e));
}
/** Hay algo para contar de ella: su foto o su historia. Mientras no, su página se encuentra en el menú completo y en el pie. */
const conHistoria = ({ pages }: Site) => { const { fields, photos } = pages['sobre-jenny']; return !!(photos.foto || photos.fotoTrabajo || fields.manera || fields.formacion); };
/** Las dos puertas, los trabajos y quién es. Con un solo servicio con página, la puerta es ese; con varios, la lista. */
export function cartel(site: Site): { trabajos: Entrada; paraVos: Entrada; producciones: Entrada; jenny: Entrada | null } {
  const propios = site.services.filter((s) => s.path && s.inMenu);
  const uno = propios.length === 1 && propios[0]!.name.length <= 14 ? propios[0]! : null;
  const [trabajos, servicios, producciones, jenny] = MENU.map(entrada) as [Entrada, Entrada, Entrada, Entrada];
  return { trabajos, paraVos: uno ? entrada({ nombre: uno.name, href: uno.path! }) : { ...servicios, nexo: ['para', 'vos'] }, producciones, jenny: conHistoria(site) ? jenny : null };
}

export interface Accion { href: string; texto: string; wa: boolean }
/** «Escribile», en el menú: por WhatsApp si hay número, con el pedido en Producciones y, si no, con la carta de Contacto. */
export const escribile = (a: Accion): Entrada => ({ nexo: a.wa ? ['por', 'WhatsApp'] : a.href.includes('#pedido') ? ['con', 'el pedido'] : ['con una', 'carta'], palabra: 'Escribile', href: a.href });
/** La acción principal. Sin un WhatsApp cargado no se inventa un número: lleva a la carta, que ya sabe qué trabajo o qué servicio miraba. */
export function escribirle(site: Site, mensaje: string, desde: { trabajo?: string; servicio?: string } = {}): Accion {
  const { whatsapp } = site.settings.contacto;
  const de = new URLSearchParams(desde).toString();
  return whatsapp ? { href: whatsappUrl(whatsapp, mensaje), texto: 'Escribile por WhatsApp', wa: true } : { href: `/contacto/${de && `?${de}`}`, texto: 'Escribile a Jenny', wa: false };
}
/** Mientras ninguna foto tenga permiso no hay trabajos a la vista: el mensaje no puede decir que los estuvo mirando. */
export const mensajeGeneral = (site: Pick<Site, 'projects'>, pagina: string) => `Hola Jenny, ${site.projects.length ? 'estuve viendo tus trabajos en la web' : 'encontré tu web'} y quiero hacerte una consulta. ¿Qué necesitás saber? (web: ${pagina})`;
export const mensajeTrabajo = (titulo: string, clave: string) => `Hola Jenny, vi «${titulo}» en tu web y me gustaría un maquillaje en esa línea. ¿Qué necesitás saber? (web: ${clave})`;
/**
 * Lo que ofrece la ficha: escribirle o, si es de los que busca una producción, el pedido con ese trabajo como referencia. En ese
 * caso `otra` es para quien lo quiere para sí. `directo` va en el menú y en la barra: desde cualquier trabajo se le puede escribir.
 */
export function accionDeTrabajo(site: Site, t: SiteProject): { mensaje: string; accion: Accion; otra: Accion | null; directo: Accion } {
  const mensaje = mensajeTrabajo(t.title, t.key), directo = escribirle(site, mensaje, { trabajo: t.key });
  if (t.audience !== 'produccion') return { mensaje, accion: directo, otra: null, directo };
  return {
    mensaje: `Hola Jenny, vi «${t.title}» en tu web y estoy armando una producción en esa línea.`,
    accion: { href: `/producciones/?trabajo=${t.key}#pedido`, texto: 'Pedí presupuesto', wa: false },
    otra: { ...directo, texto: directo.wa ? 'Es para mí: escribile por WhatsApp' : 'Es para mí: escribile a Jenny' }, directo,
  };
}
export const MENSAJE_PRODUCCION = 'Hola Jenny, estoy armando una producción para esta semana y necesito maquillaje. ¿Tenés algún día libre? Te paso fecha, lugar y cantidad de personas. (web: producciones)';
export const instagramUrl = (site: Site) => (site.settings.contacto.instagram ? `https://www.instagram.com/${site.settings.contacto.instagram}/` : null);

/** Párrafos de un texto escrito en el panel: un renglón en blanco los separa. */
export const parrafos = (texto: string | undefined) => (texto ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
