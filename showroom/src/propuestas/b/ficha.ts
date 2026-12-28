import { anchoLegible, encuadres, vista, type Trabajo } from '@base/contenido';
import { proporcion, topeDe } from './fila';
import { cifra } from './letra';
import { primero } from './montaje';

interface Plano { foto: string; ancho: string; celular: string }
// Lo elegido mirando cada foto: con qué encuadre abre y con cuál se acerca. Una foto nueva se arma sola.
const APERTURA: Record<string, string> = { f07: 'tapa-vertical' };
const CERCA: Record<string, string> = { f03: 'detalle-rostro', f05: 'retrato', f07: 'doble' };

/** Todas las fotos del trabajo, en su orden y sin repetir. La portada va primera. */
const fotosDe = (t: Trabajo) => [...new Set([t.portada, ...[...t.fotos].sort((a, b) => a.orden - b.orden).map((f) => f.id)].map((id) => id.toLowerCase()))];

/**
 * Dónde va cada foto. La portada abre, junto al crédito. Si hay una segunda, acompaña a las notas; si hay más, van todas
 * en filas y a las notas las acompaña la portada, de cerca.
 */
export function planosDe(t: Trabajo): { apertura: Plano; cerca: Plano; resto: string[] } {
  const [portada, ...otras] = fotosDe(t) as [string, ...string[]];
  const segunda = otras.length === 1 ? otras[0] : undefined;
  const cerca = segunda
    ? ['retrato', 'tapa-vertical'].find((c) => encuadres(segunda).includes(c) && anchoLegible(segunda, c) >= 340) ?? 'completa'
    : CERCA[portada] ?? primero(portada, 'cara', 'detalle-rostro', 'retrato', 'tapa-vertical');
  return {
    apertura: { foto: portada, ancho: APERTURA[portada] ?? primero(portada, 'horizontal', 'tapa-horizontal'), celular: primero(portada, 'tapa-vertical') },
    cerca: { foto: segunda ?? portada, ancho: cerca, celular: cerca },
    resto: segunda ? [] : otras,
  };
}

/** Una fila de fotos enteras: cuánto suman sus proporciones y hasta qué alto se pueden mostrar todas. */
const medida = (fotos: string[]) => ({
  suma: cifra(fotos.reduce((s, f) => s + proporcion(f, 'completa'), 0)),
  tope: Math.floor(Math.min(768, ...fotos.map((f) => topeDe(f, 'completa') / proporcion(f, 'completa')))),
});

/** Parte la lista en filas, sin desordenarla: que cada una sume lo más cerca posible de `justo` y, si lleva varias, nunca más de `maximo`. */
function partir(fotos: string[], justo: number, maximo: number): string[][] {
  // Desde la última hacia atrás: la mejor manera de repartir lo que queda a partir de cada foto.
  const mejor: Array<{ costo: number; filas: string[][] }> = [{ costo: 0, filas: [] }];
  for (let desde = fotos.length - 1; desde >= 0; desde--) {
    const opciones = fotos.slice(desde).map((_, i, cola) => {
      const fila = cola.slice(0, i + 1);
      const { suma } = medida(fila);
      const despues = mejor[i]!;
      return { costo: i > 0 && suma > maximo ? Infinity : Math.log(suma / justo) ** 2 + despues.costo, filas: [fila, ...despues.filas] };
    });
    mejor.unshift(opciones.reduce((a, b) => (b.costo < a.costo ? b : a)));
  }
  return mejor[0]!.filas;
}

/** Las fotos en filas para pantalla ancha, y cada fila partida otra vez para el celular. */
export const enFilas = (fotos: string[]) => partir(fotos, 2.6, 3.7).map((fila) => ({ ...medida(fila), partes: partir(fila, 1.5, 1.65).map((parte) => ({ ...medida(parte), fotos: parte })) }));

export interface Escena { detalles: Array<{ foto: string; vista: string; epigrafe: string }>; notas: Trabajo['notas'] }
const TEMAS = [
  { detalle: /^(ojos|cejas|perfil)$/, nota: /^(ojos|delineado|pestañas|cejas)/i },
  { detalle: /^labios$/, nota: /^labios/i },
  { detalle: /^piel$/, nota: /^(piel|rubor)/i },
];
/** Cuánto se parecen dos encuadres de una foto, de 0 a 1: lo que comparten sobre lo que ocupan juntos. */
function parecido(foto: string, a: string, b: string) {
  const [[ax, ay, aw, ah], [bx, by, bw, bh]] = [vista(foto, a).recorte, vista(foto, b).recorte];
  const comun = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx)) * Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
  return comun / (aw * ah + bw * bh - comun);
}

/** Cada acercamiento con lo que hay para mirar en él. No se repite lo que ya muestra el primer plano grande. */
export const escenas = (t: Trabajo, cerca: Plano): Escena[] => TEMAS
  .map((tema) => ({
    detalles: t.detalles.filter((d) => tema.detalle.test(d.rasgo)).map((d) => ({ foto: d.foto.toLowerCase(), vista: `detalle-${d.rasgo}`, epigrafe: d.epigrafe })).filter((d) => encuadres(d.foto).includes(d.vista) && !(d.foto === cerca.foto && parecido(d.foto, d.vista, cerca.ancho) > 0.6)),
    notas: t.notas.filter((n) => tema.nota.test(n.rasgo)),
  }))
  .filter((e) => e.notas.length || e.detalles.length);
