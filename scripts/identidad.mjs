// Dibuja las imágenes de la identidad: el icono del navegador, el del teléfono y la que se ve al compartir una página sin foto.
// Se corre a mano cuando cambia algo y se guarda el resultado:  node scripts/identidad.mjs
// La J sobre tinta es la de la primera versión; acá se dibuja con Playfair, que es la letra del sitio, y se guarda como trazo.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const RAIZ = join(import.meta.dirname, '..');
const LETRAS = `<style>@font-face { font-family: Titulos; src: url(/playfair-1.woff2); } @font-face { font-family: Titulos; font-style: italic; src: url(/playfair-italica-1.woff2); } @font-face { font-family: Texto; src: url(/jost-1.woff2); font-weight: 300 600; } * { margin: 0; box-sizing: border-box; }`;
const icono = (radio) => `<!doctype html>${LETRAS} body { display: grid; place-items: center; width: 512px; height: 512px; border-radius: ${radio}px; background: #16120e; } b { font: 400 330px/1 Titulos; color: #e5d7c6; translate: 0 -14px; }</style><b>J</b>`;
const compartir = `<!doctype html><meta charset="utf-8">${LETRAS} body { display: flex; flex-direction: column; justify-content: center; width: 1200px; height: 630px; padding: 0 96px; background: #f7f2ec; color: #16120e; } p { font: 400 24px/1.4 Texto; letter-spacing: .24em; text-transform: uppercase; color: #6f6153; } h1 { margin: 34px 0 40px; font: 400 124px/1 Titulos; } em { display: block; }</style>
<p>Jenny Rojas</p><h1>Makeup, Hair <em>&amp; Brows.</em></h1><p>Las Cañitas · Buenos Aires</p>`;

let html = '';
const servidor = createServer((q, r) => { if (q.url.endsWith('.woff2')) r.end(readFileSync(join(RAIZ, 'public/tipografias', q.url.slice(1)))); else { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(html); } }).listen(0);
const navegador = await chromium.launch();
async function foto(documento, width, height) {
  html = documento;
  const pagina = await navegador.newPage({ viewport: { width, height } });
  await pagina.goto(`http://localhost:${servidor.address().port}/`);
  await pagina.evaluate(() => document.fonts.ready);
  const png = await pagina.screenshot({ omitBackground: true });
  await pagina.close();
  return png;
}
const cuadrado = await foto(icono(0), 512, 512), redondo = await foto(icono(112), 512, 512);
await sharp(cuadrado).resize(180).png({ palette: true }).toFile(join(RAIZ, 'public/icono-180.png'));
// Un .ico es un PNG con un encabezado de 22 bytes.
const png = await sharp(redondo).resize(32).png({ palette: true }).toBuffer();
const cabeza = Buffer.alloc(22);
cabeza.writeUInt16LE(1, 2); cabeza.writeUInt16LE(1, 4); cabeza.writeUInt8(32, 6); cabeza.writeUInt8(32, 7); cabeza.writeUInt16LE(1, 10); cabeza.writeUInt16LE(32, 12); cabeza.writeUInt32LE(png.length, 14); cabeza.writeUInt32LE(22, 18);
writeFileSync(join(RAIZ, 'public/favicon.ico'), Buffer.concat([cabeza, png]));
await sharp(await foto(compartir, 1200, 630)).png({ palette: true, colours: 64 }).toFile(join(RAIZ, 'public/compartir.png'));
await navegador.close();
servidor.close();
console.log('[identidad] favicon.ico, icono-180.png y compartir.png. favicon.svg es el de la primera versión y se edita a mano.');
