// El color de un punto de la foto. El sitio dice que los colores están medidos en la foto: por eso no se eligen a mano.

/** Promedio de los píxeles del medio: deja afuera los brillos y las sombras de la textura. `d` viene como RGBA. */
export function tonoDe(d: ArrayLike<number>): string {
  const px: Array<[number, number, number, number]> = [];
  for (let i = 0; i + 3 < d.length; i += 4) px.push([d[i]!, d[i + 1]!, d[i + 2]!, 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!]);
  px.sort((a, b) => a[3] - b[3]);
  const corte = Math.floor(px.length * 0.2);
  const medio = px.slice(corte, Math.max(corte + 1, px.length - corte));
  return `#${[0, 1, 2].map((c) => Math.round(medio.reduce((s, p) => s + p[c as 0 | 1 | 2], 0) / medio.length).toString(16).padStart(2, '0')).join('')}`;
}

/** Mide un cuadradito del 1,5 % del ancho alrededor del punto. `x` e `y`, de 0 a 1. */
export async function medirTono(src: string, x: number, y: number): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const [W, H] = [img.naturalWidth, img.naturalHeight];
  const lado = Math.max(3, Math.round(W * 0.015));
  const lienzo = document.createElement('canvas');
  lienzo.width = lado; lienzo.height = lado;
  const g = lienzo.getContext('2d', { willReadFrequently: true })!;
  const dentro = (n: number, max: number) => Math.min(max - lado, Math.max(0, Math.round(n - lado / 2)));
  g.drawImage(img, dentro(x * W, W), dentro(y * H, H), lado, lado, 0, 0, lado, lado);
  return tonoDe(g.getImageData(0, 0, lado, lado).data);
}
