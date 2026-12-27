// La regla de la propuesta: la forma de las franjas dice qué luz se ve en la foto, y el color sale de la foto.
//
//   De día             tres franjas, hacia el lado de la ventana
//   Con flash          tres franjas hacia los dos lados, blanca junto a la foto
//   Frente al espejo   las franjas van y vuelven
//   De noche           una sola
//
// Las luces son cuatro y no se agregan otras. Lo que crece con cada trabajo son los tonos.
import { anchoLegible, creditosPendientes, encuadres, foto as fotoDe, LUZ, LUZ_NOMBRE, mesDe, oficiosDe, trabajos, vista, type Luz, type Trabajo } from '@base/contenido';
import { enumerar } from '@base/mensajes';
import { denoche, enCss, escalera, type Escalera } from './tono';

/** De la mañana a la noche. */
export const LUCES: Array<{ id: Luz; nombre: string; corto: string }> = [
  { id: 'dia', nombre: LUZ_NOMBRE.dia, corto: 'Día' },
  { id: 'flash', nombre: LUZ_NOMBRE.flash, corto: 'Flash' },
  { id: 'espejo', nombre: LUZ_NOMBRE.espejo, corto: 'Espejo' },
  { id: 'noche', nombre: LUZ_NOMBRE.noche, corto: 'Noche' },
];
export const luzDe = (t: Trabajo): Luz => LUZ[t.slug] ?? 'dia';
/** Nadie confirmó con qué luz se hizo cada foto: se dice lo que se ve en ella, no un dato de la sesión. */
export const seVe = (t: Trabajo) => LUZ_NOMBRE[luzDe(t)].toLowerCase();
export const conLuz = (id: Luz): Trabajo[] => trabajos.filter((t) => luzDe(t) === id);
/** Todos, de la mañana a la noche; dentro de cada luz, en el orden que elija Jenny. Después de la noche vuelve la mañana. */
export const delDia: Trabajo[] = LUCES.flatMap((l) => conLuz(l.id));
/** Los trabajos que una página nombra, si siguen publicados: retirar uno no puede romper el sitio. */
export const estos = (...slugs: string[]): Trabajo[] => slugs.flatMap((s) => trabajos.filter((t) => t.slug === s));
export const queSigue = (t: Trabajo): Trabajo => delDia[(delDia.indexOf(t) + 1) % delDia.length]!;

/** De qué parte de la foto sale el color. `nota` toma el tono ya medido en contenido/proyectos.json; `tono`, uno medido aparte. */
const COLOR: Record<string, { nota?: string; tono?: string; de: string }> = {
  'piel-satinada': { tono: '#acc3cb', de: 'del vidrio de la ventana' }, // promedio en (0,70 · 0,20) de F04
  'sombra-lila-metalizada': { nota: 'Ojos', de: 'del párpado' },
  'cejas-hacia-arriba': { nota: 'Labios', de: 'del contorno del labio' },
  'labio-rosa-ladrillo': { nota: 'Labios', de: 'del labio' },
  'rubor-alto-y-linea-corta': { nota: 'Piel', de: 'del rubor' },
  'labio-coral-a-pincel': { nota: 'Labios, al final', de: 'del labio' },
  'labio-cacao-de-noche': { nota: 'Labios', de: 'del labio' },
};
export function colorDe(t: Trabajo): Escalera & { de: string } {
  const c = COLOR[t.slug];
  const nota = t.notas.find((n) => n.rasgo === c?.nota) ?? t.notas.find((n) => n.tono);
  const tono = c?.tono ?? nota?.tono ?? vista(t.portada).color;
  const pasos = luzDe(t) === 'noche' ? denoche(tono) : escalera(tono, { blanca: luzDe(t) === 'flash' });
  return { ...pasos, de: c?.de ?? 'de la foto' };
}
export const estiloDe = (t: Trabajo) => enCss(colorDe(t));

/** El encuadre de cada foto según dónde va. parada: 4:5 · celular: la que abre la ficha ahí, si conviene otra · acostada: 3:2, solo si el archivo la aguanta · escena: la de Inicio, si conviene otra · entera: la de la ficha · abre: la del visor. */
interface Encuadres { foto: string; parada: string; celular?: string; acostada?: string; escena?: string; entera: string; abre?: string }
const ENCUADRES: Record<string, Encuadres> = {
  'piel-satinada': { foto: 'f04', parada: 'retrato', acostada: 'horizontal', entera: 'tapa-vertical', abre: 'completa' },
  'sombra-lila-metalizada': { foto: 'f03', parada: 'tapa-vertical', acostada: 'completa', escena: 'compartir', entera: 'completa' },
  'cejas-hacia-arriba': { foto: 'f10', parada: 'retrato', entera: 'completa' },
  'labio-rosa-ladrillo': { foto: 'f02', parada: 'tapa-vertical', acostada: 'completa', entera: 'completa' },
  'rubor-alto-y-linea-corta': { foto: 'f07', parada: 'tapa-vertical', entera: 'completa' },
  'labio-coral-a-pincel': { foto: 'f09', parada: 'tapa-vertical', celular: 'proceso', acostada: 'horizontal', entera: 'horizontal' },
  'labio-cacao-de-noche': { foto: 'f05', parada: 'tapa-vertical', acostada: 'horizontal', entera: 'tapa-vertical', abre: 'completa' },
};
/** El primer encuadre de la lista que la foto tenga. «completa» no falta nunca: una foto recién subida funciona sola. */
export const primero = (id: string, ...lista: Array<string | undefined>): string => lista.find((v) => v && encuadres(id).includes(v)) ?? 'completa';
export function encuadresDe(t: Trabajo): Encuadres {
  const e = ENCUADRES[t.slug];
  const foto = e && t.fotos.some((f) => f.id.toLowerCase() === e.foto) ? e.foto : t.portada.toLowerCase();
  const siHay = (v?: string) => (v && encuadres(foto).includes(v) ? v : undefined);
  return { foto, parada: primero(foto, e?.parada, 'tapa-vertical', 'retrato'), celular: siHay(e?.celular), acostada: siHay(e?.acostada), escena: siHay(e?.escena), entera: primero(foto, e?.entera), abre: siHay(e?.abre) };
}
/** Si la foto todavía no tiene encuadre vertical, se recorta alrededor de su punto de interés. */
export const focoDe = (id: string, cual: string) => (cual === 'completa' ? `;--foco:${fotoDe(id).foco.x}% ${fotoDe(id).foco.y}%` : '');
/** Lo más ancho que se puede mostrar un encuadre, en px: lo que se ve nítido más un tercio. */
export const tope = (id: string, cual: string) => Math.floor(anchoLegible(id, cual) * 1.33);
export const proporcion = (id: string, cual: string) => { const v = vista(id, cual); return v.ancho / v.alto; };

/** Qué hizo Jenny, según el crédito escrito. Vacío si no hay ninguno. */
export const deJenny = (t: Trabajo): string => { const suyo = oficiosDe(t); return suyo.length ? `${suyo.join(', ')}: Jenny Rojas.` : ''; };
/** Qué hizo Jenny y quién hizo el resto, en una línea. Nunca un nombre sin verificar. */
export const quienHizo = (t: Trabajo): string => [deJenny(t), t.aclaracion].filter(Boolean).join(' ');
/** Los créditos que se conocen, por rol. */
export const equipoDe = (t: Trabajo): Array<[string, string]> => [
  ...oficiosDe(t).map((o): [string, string] => [o, 'Jenny Rojas']),
  ...(t.aclaracion ? [['Peinado', 'De otra persona del equipo'] as [string, string]] : []),
];
/** Los que faltan. Se dicen una sola vez, en la ficha. */
export const faltanDe = (t: Trabajo): string => {
  const roles = creditosPendientes(t).filter((rol) => !(rol === 'Peinado' && t.aclaracion)).map((rol) => (rol === 'En la foto' ? 'modelo' : rol.toLowerCase()));
  return enumerar([...new Set(roles)]).replace(/^./, (l) => l.toUpperCase());
};
/** El título largo, sin la firma: lo que se busca en Google y lo que se lee debajo del nombre. */
export const bajadaDe = (t: Trabajo) => t.seo.titulo.replace(/ \| Jenny Rojas.*$/, '');
export { mesDe };
