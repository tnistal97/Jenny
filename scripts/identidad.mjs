// Dibuja las imágenes de la identidad: el icono del navegador, el del teléfono y la que se ve al compartir una página sin foto.
// Se corre a mano cuando cambia algo y se guarda el resultado:  node scripts/identidad.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const RAIZ = join(import.meta.dirname, '..');
const [NOCHE, LUZ, ROJO, GRIS] = ['#020202', '#f1efe9', '#ff4630', '#a3a19a'];
// La J y la R de Six Caps, en sus propias unidades: la mayúscula mide 1728 y cada letra avanza 512.
const J = 'M448 -160Q445 -106 424 -64Q415 -46 401 -28.5Q387 -11 367 2.5Q347 16 319.5 24Q292 32 256 32Q220 32 192.5 24Q165 16 145 2.5Q125 -11 111 -28.5Q97 -46 88 -64Q67 -106 64 -160V-832H192V-160Q192 -148 193 -131.5Q194 -115 200 -100Q206 -85 219 -74.5Q232 -64 256 -64Q280 -64 293 -74.5Q306 -85 312 -100Q318 -115 319 -131.5Q320 -148 320 -160V-1728H448Z';
const R = 'M448 -1024Q448 -952 424 -924Q400 -896 352 -896Q376 -896 394 -885Q412 -874 424 -856Q436 -838 442 -815Q448 -792 448 -768V0H320V-800Q320 -824 309 -837Q298 -850 280 -856Q262 -862 239 -863Q216 -864 192 -864V0H64V-1728H192Q240 -1728 286 -1725.5Q332 -1723 368 -1708Q404 -1693 426 -1660.5Q448 -1628 448 -1568ZM320 -1568Q320 -1592 313.5 -1605Q307 -1618 292 -1624Q277 -1630 252.5 -1631Q228 -1632 192 -1632V-928Q216 -928 239 -929Q262 -930 280 -936Q298 -942 309 -955Q320 -968 320 -992Z';

/** Las iniciales en rojo sobre negro. `alto`: cuánto del cuadro ocupa la letra. */
const icono = (alto) => {
  const e = (1000 * alto) / 1728;
  const ancho = 896 * e; // de la tinta de la J a la tinta de la R
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="${NOCHE}"/><g fill="${ROJO}" transform="translate(${((1000 - ancho) / 2 - 64 * e).toFixed(1)} ${((1000 + 1728 * e) / 2 - 8 * e).toFixed(1)}) scale(${e.toFixed(4)})"><path d="${J}"/><path d="${R}" transform="translate(512)"/></g></svg>`;
};
const chico = icono(0.92);
writeFileSync(join(RAIZ, 'public/favicon.svg'), `${chico}\n`);
await sharp(Buffer.from(icono(0.7))).resize(180).png({ palette: true }).toFile(join(RAIZ, 'public/icono-180.png'));
// Un .ico es un PNG con un encabezado de 22 bytes.
const png = await sharp(Buffer.from(chico)).resize(32).png({ palette: true }).toBuffer();
const cabeza = Buffer.alloc(22);
cabeza.writeUInt16LE(1, 2); cabeza.writeUInt16LE(1, 4); cabeza.writeUInt8(32, 6); cabeza.writeUInt8(32, 7); cabeza.writeUInt16LE(1, 10); cabeza.writeUInt16LE(32, 12); cabeza.writeUInt32LE(png.length, 14); cabeza.writeUInt32LE(22, 18);
writeFileSync(join(RAIZ, 'public/favicon.ico'), Buffer.concat([cabeza, png]));

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Alta; src: url(/six-caps.woff2); } @font-face { font-family: Texto; src: url(/special-gothic.woff2); font-weight: 400 700; }
* { margin: 0; box-sizing: border-box; } body { width: 1200px; height: 630px; padding: 58px 60px; overflow: hidden; background: ${NOCHE}; color: ${LUZ}; }
p { font: 400 38px/1.2 Texto; } .alta { font-family: Alta; font-weight: 400; font-kerning: none; text-transform: uppercase; white-space: nowrap; }
.arriba { display: flex; align-items: center; gap: 18px; color: ${GRIS}; font: 400 30px/1 Texto; } .arriba b { color: ${LUZ}; font-size: 104px; line-height: .84375; }
.nombre { margin: 30px 0 40px -14px; color: ${ROJO}; font-size: 452px; line-height: .79342; height: .84375em; }</style>
<div class="arriba">maquillaje <b class="alta"></b></div><div class="nombre alta">Jenny Rojas</div><p>Makeup, hair &amp; brow artist en Buenos Aires</p>`;
const servidor = createServer((q, r) => { if (q.url.endsWith('.woff2')) r.end(readFileSync(join(RAIZ, 'public/tipografias', q.url.slice(1)))); else { r.setHeader('content-type', 'text/html'); r.end(html); } }).listen(0);
const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1200, height: 630 } });
await pagina.goto(`http://localhost:${servidor.address().port}/`);
await pagina.evaluate(() => document.fonts.ready);
await sharp(await pagina.screenshot()).png({ palette: true, colours: 48 }).toFile(join(RAIZ, 'public/compartir.png'));
await navegador.close();
servidor.close();
console.log('[identidad] favicon.svg, favicon.ico, icono-180.png y compartir.png');
