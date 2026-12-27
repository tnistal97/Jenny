// El contenido común de las cuatro propuestas: el mismo que usa el sitio definitivo.
// Nada privado sale de acá: los créditos sin verificar, los pendientes y los permisos quedan afuera.
import catalogo from '@contenido/fotos/catalogo.json';
import datos from '@contenido/proyectos.json';
import textos from '@contenido/textos.json';
import indiceCompleto from '../../public/fotos/indice.json';

// ───────────────────────── fotos ─────────────────────────

export interface Tamano { ancho: number; alto: number; archivos: { webp: string } }
export interface Vista { nombre: string; alt: string; ancho: number; alto: number; color: string; tamanos: Tamano[] }
export interface FotoIndice { foco: { x: number; y: number }; vistas: Record<string, Vista>; compartir: string | null }
const indice = (indiceCompleto as unknown as { fotos: Record<string, FotoIndice> }).fotos;
interface Ficha { id: string; ancho: number; mostrarHasta: number; recortes: Array<{ id: string; mostrarHasta: number }> }
const fichas = new Map((catalogo as unknown as Ficha[]).map((f) => [f.id, f]));

export function foto(id: string): FotoIndice {
  const f = indice[id.toLowerCase()];
  if (!f) throw new Error(`No existe la foto ${id} (o no se puede usar)`);
  return f;
}
export function vista(id: string, cual = 'completa'): Vista {
  const v = foto(id).vistas[cual];
  if (!v) throw new Error(`La foto ${id} no tiene el encuadre «${cual}». Tiene: ${Object.keys(foto(id).vistas).join(', ')}`);
  return v;
}
/** Encuadres disponibles de una foto, para elegir. */
export const encuadres = (id: string) => Object.keys(foto(id).vistas);
/** Ancho máximo en pantalla, en px CSS, sin que la foto se note blanda. Sale del detalle real medido en cada una. */
export function anchoLegible(id: string, cual = 'completa'): number {
  const ficha = fichas.get(id.toLowerCase());
  const v = vista(id, cual);
  if (!ficha) return v.ancho;
  const propio = cual === 'completa' ? ficha.mostrarHasta : ficha.recortes.find((r) => r.id === cual)?.mostrarHasta;
  return propio ?? Math.round(ficha.mostrarHasta * (v.ancho / ficha.ancho));
}
export const srcFoto = (archivo: string) => `/fotos/${archivo}`;

// ───────────────────────── trabajos ─────────────────────────

export type Trabajo = (typeof datos.proyectos)[number];
export const trabajos: Trabajo[] = [...datos.proyectos].sort((a, b) => a.orden - b.orden);
export const destacados = trabajos.filter((t) => t.destacado);
export const trabajo = (slug: string): Trabajo => {
  const t = trabajos.find((x) => x.slug === slug);
  if (!t) throw new Error(`No existe el trabajo ${slug}`);
  return t;
};
export const matriz = datos.matriz;
const OFICIOS: Record<string, string> = { makeup: 'Maquillaje', hair: 'Peinado', brows: 'Cejas' };
/** Lo que hizo Jenny según el crédito escrito. Vacío si no hay ninguno: no se deduce de la foto. */
export const oficiosDe = (t: Trabajo) => t.oficios.map((o) => OFICIOS[o] ?? o);
export const mesDe = (t: Trabajo) => (t.fecha ? new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${t.fecha}T12:00:00Z`)) : null);
/** El siguiente en el orden del portfolio; del último se vuelve al primero. */
export const siguiente = (t: Trabajo): Trabajo => trabajos[(trabajos.indexOf(t) + 1) % trabajos.length]!;
export const relacionados = (t: Trabajo) => t.relacionados.flatMap((r) => { const x = trabajos.find((y) => y.slug === r.slug); return x ? [{ trabajo: x, motivo: r.motivo }] : []; });

/** Lo que se ve en cada trabajo y nadie confirmó todavía. En las propuestas se muestra como un renglón que falta, sin nombres. */
export const creditosPendientes = (t: Trabajo) => t.creditos.filter((c) => !c.verificado && !/maquill/i.test(c.rol)).map((c) => c.rol);

// ───────────────────────── textos ─────────────────────────

export const paginas = textos.paginas;
export const servicios = textos.servicios;
export const preguntas = textos.preguntas;
export const instagram = textos.ajustes.contacto.instagram;
export const ciudad = textos.ajustes.zona.city;
/** Un texto de varios párrafos, partido. */
export const parrafos = (texto: string) => texto.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

export const mensajeGeneral = (pagina: string) => textos.mensajes.general.replace('{pagina}', pagina);
export const mensajeTrabajo = (t: Trabajo) => textos.mensajes.proyecto.replace('{titulo}', t.titulo).replace('{clave}', t.slug);
export const mensajeProduccion = textos.mensajes.produccion;

// ───────────────────────── rutas ─────────────────────────

export type Letra = 'a' | 'b' | 'c' | 'd';
/** Todas las direcciones de una propuesta. No se escriben a mano. */
export const rutas = (p: Letra) => ({
  inicio: `/${p}/index.html`,
  portfolio: `/${p}/portfolio.html`,
  trabajo: (slug: string) => `/${p}/portfolio/${slug}.html`,
  servicio: (key: string) => `/${p}/${key}.html`,
  producciones: `/${p}/producciones.html`,
  sobre: `/${p}/sobre-jenny.html`,
  contacto: `/${p}/contacto.html`,
  privacidad: `/${p}/privacidad.html`,
  instagram: `https://www.instagram.com/${instagram}/`,
});
