// Convierte todas las URLs absolutas de raíz ("/algo") del build en rutas relativas.
//
// Por qué: el showroom tiene que funcionar igual servido desde la raíz de un dominio,
// desde una subcarpeta o dentro de un visor que aloja los archivos en una ruta propia.
// En el código fuente escribimos siempre rutas desde la raíz ("/a/portfolio.html",
// "/media/foto.webp"); este paso las reescribe después de `astro build`.
//
// También agrega `data-root` al <html> de cada página para que los scripts que arman
// URLs en tiempo de ejecución sepan dónde está la raíz del sitio.

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const URL_ATTRS = [
  'href',
  'src',
  'poster',
  'action',
  'data-src',
  'data-href',
  'data-full',
  'data-page',
  'data-preview',
];
const SRCSET_ATTRS = ['srcset', 'imagesrcset', 'data-srcset'];

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

/** Prefijo relativo desde el archivo hasta la raíz de dist: "", "../", "../../"… */
function prefixFor(file) {
  const rel = relative(DIST, dirname(file));
  if (!rel) return '';
  return rel.split(sep).map(() => '..').join('/') + '/';
}

function isRootAbsolute(url) {
  return url.startsWith('/') && !url.startsWith('//');
}

/** "/a/portfolio.html?x#y" → "../a/portfolio.html?x#y" ; "/" → "../index.html" ; "/a/" → "../a/index.html" */
function toRelative(url, prefix) {
  const match = url.match(/^([^?#]*)(.*)$/);
  let path = match[1];
  const tail = match[2];
  if (path.endsWith('/')) path += 'index.html';
  const rel = prefix + path.slice(1);
  return (rel || './') + tail;
}

function rewriteHtml(html, prefix) {
  let out = html;

  for (const attr of URL_ATTRS) {
    const re = new RegExp(`(\\s${attr}=)(["'])(.*?)\\2`, 'g');
    out = out.replace(re, (whole, head, quote, value) =>
      isRootAbsolute(value) ? `${head}${quote}${toRelative(value, prefix)}${quote}` : whole,
    );
  }

  for (const attr of SRCSET_ATTRS) {
    const re = new RegExp(`(\\s${attr}=)(["'])(.*?)\\2`, 'g');
    out = out.replace(re, (_whole, head, quote, value) => {
      const rewritten = value
        .split(',')
        .map((candidate) => {
          const trimmed = candidate.trim();
          if (!trimmed) return trimmed;
          const [url, ...descriptor] = trimmed.split(/\s+/);
          const next = isRootAbsolute(url) ? toRelative(url, prefix) : url;
          return [next, ...descriptor].join(' ');
        })
        .join(', ');
      return `${head}${quote}${rewritten}${quote}`;
    });
  }

  // url(/...) dentro de <style> y de atributos style.
  out = out.replace(/url\((['"]?)\/(?!\/)/g, (_whole, quote) => `url(${quote}${prefix || './'}`);

  // Raíz del sitio disponible para los scripts.
  out = out.replace(/<html(\s|>)/, (_whole, next) => `<html data-root="${prefix || './'}"${next}`);

  return out;
}

function rewriteCss(css, prefix) {
  return css.replace(/url\((['"]?)\/(?!\/)/g, (_whole, quote) => `url(${quote}${prefix || './'}`);
}

const files = await walk(DIST);
let htmlCount = 0;
let cssCount = 0;

for (const file of files) {
  if (file.endsWith('.html')) {
    const prefix = prefixFor(file);
    const source = await readFile(file, 'utf8');
    await writeFile(file, rewriteHtml(source, prefix));
    htmlCount += 1;
  } else if (file.endsWith('.css')) {
    const prefix = prefixFor(file);
    const source = await readFile(file, 'utf8');
    const next = rewriteCss(source, prefix);
    if (next !== source) await writeFile(file, next);
    cssCount += 1;
  }
}

console.log(`[relativizar] ${htmlCount} páginas HTML y ${cssCount} hojas de estilo con rutas relativas.`);
