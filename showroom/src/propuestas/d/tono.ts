// Un tono medido en la foto se vuelve una escalera: del blanco, pegado a la foto, al color lleno.
// Se mezcla en OKLab para que los tres pasos se vean parejos con un lila, un ladrillo o un cacao.
type Terna = [number, number, number];

export const TINTA = '#0e161b';
export const CLARO = '#f6f8f8';

const lineal = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const curva = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const aRgb = (hex: string) => [1, 3, 5].map((i) => lineal(parseInt(hex.slice(i, i + 2), 16) / 255)) as Terna;
const aLab = (hex: string): Terna => {
  const [r, g, b] = aRgb(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const aHex = ([L, a, b]: Terna) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const canales = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `#${canales.map((c) => Math.round(Math.min(1, curva(Math.max(0, c))) * 255).toString(16).padStart(2, '0')).join('')}`;
};
export function mezclar(de: string, a: string, cuanto: number): string {
  const [x, y] = [aLab(de), aLab(a)];
  return aHex(x.map((v, i) => v + (y[i]! - v) * cuanto) as Terna);
}
export function contraste(a: string, b: string): number {
  const luz = (hex: string) => { const [r, g, z] = aRgb(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * z; };
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

export interface Escalera { campo: string; l1: string; l2: string; l3: string; texto: string; inverso: string; claridad: string }
/** Si el tono queda en el medio y ninguna tinta llega a 4,6:1, se corre lo justo hasta que una llegue. */
export function escalera(tono: string, { blanca = false } = {}): Escalera {
  let campo = tono;
  let texto = contraste(TINTA, campo) >= contraste(CLARO, campo) ? TINTA : CLARO;
  while (contraste(texto, campo) < 4.6) campo = mezclar(campo, texto === TINTA ? '#ffffff' : '#000000', 0.04);
  return { campo, l1: blanca ? '#ffffff' : mezclar(campo, '#ffffff', 0.94), l2: mezclar(campo, '#ffffff', 0.66), l3: mezclar(campo, '#ffffff', 0.33), texto, inverso: texto === TINTA ? CLARO : TINTA, claridad: '#fcfdfd' };
}
/** De noche hay una sola franja, y es el tono. */
export const denoche = (tono: string): Escalera => ({ campo: '#020202', l1: tono, l2: '#020202', l3: '#020202', texto: CLARO, inverso: TINTA, claridad: CLARO });
export const enCss = (e: Escalera) => `--campo:${e.campo};--l1:${e.l1};--l2:${e.l2};--l3:${e.l3};--texto:${e.texto};--inverso:${e.inverso};--claridad:${e.claridad}`;
