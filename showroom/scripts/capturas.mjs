// Las imágenes de la portada del showroom: cada propuesta, como se ve al abrirla en escritorio y en un iPhone.
//   node scripts/capturas.mjs [http://localhost:4400]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] ?? 'http://localhost:4400';
const salida = join(fileURLToPath(import.meta.url), '../../public/capturas');
mkdirSync(salida, { recursive: true });
const navegador = await chromium.launch();
for (const [pantalla, opciones] of [
  ['escritorio', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }],
  ['iphone', { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
]) {
  const ctx = await navegador.newContext({ ...opciones, reducedMotion: 'reduce', locale: 'es-AR' });
  for (const letra of 'abcd') {
    const p = await ctx.newPage();
    await p.goto(`${url}/${letra}/index.html`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(400);
    await p.screenshot({ path: join(salida, `${letra}-inicio-${pantalla}.jpg`), type: 'jpeg', quality: 84 });
    await p.close();
  }
  await ctx.close();
}
await navegador.close();
console.log(`Capturas en ${salida}`);
