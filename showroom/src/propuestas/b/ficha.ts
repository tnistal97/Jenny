import { encuadres, vista, type Trabajo } from '@base/contenido';
import { primero } from './montaje';

interface Plano { foto: string; ancho: string; celular: string }
// La foto que abre la ficha junto al crédito, y el primer plano grande de más abajo. Lo que no está acá se arma solo.
const A_MANO: Record<string, { apertura?: Plano; cerca?: Plano }> = {
  'sombra-lila-metalizada': { cerca: { foto: 'f03', ancho: 'detalle-rostro', celular: 'detalle-rostro' } },
  'labio-coral-a-pincel': { cerca: { foto: 'f06', ancho: 'retrato', celular: 'retrato' } },
  'labio-cacao-de-noche': { apertura: { foto: 'f05', ancho: 'horizontal', celular: 'tapa-vertical' }, cerca: { foto: 'f05', ancho: 'retrato', celular: 'retrato' } },
  'rubor-alto-y-linea-corta': { apertura: { foto: 'f07', ancho: 'tapa-vertical', celular: 'tapa-vertical' }, cerca: { foto: 'f07', ancho: 'doble', celular: 'doble' } },
};

export function planosDe(t: Trabajo): { apertura: Plano; cerca: Plano } {
  const foto = t.portada.toLowerCase();
  const cara = primero(foto, 'cara', 'detalle-rostro', 'retrato', 'tapa-vertical');
  return {
    apertura: { foto, ancho: primero(foto, 'horizontal', 'tapa-horizontal'), celular: primero(foto, 'tapa-vertical') },
    cerca: { foto, ancho: cara, celular: cara },
    ...A_MANO[t.slug],
  };
}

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
