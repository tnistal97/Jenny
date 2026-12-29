#!/usr/bin/env node
// HISTÓRICO: es del sitio anterior, el de Netlify. Para revisar el publicado hoy: npm run verificar
//
// Compara el sitio publicado con la compilación local del repositorio y escribe un informe en Markdown.
//
//   node scripts/comparar-produccion.mjs <dirección publicada> <carpeta compilada> [opciones]
//   node scripts/comparar-produccion.mjs https://portafoliojenny.netlify.app out
//
//   --informe <archivo>   dónde escribir (por defecto docs/auditoria/produccion-vs-repositorio.md)
//   --guardar <carpeta>   guarda ahí las fotos publicadas que no estén en el respaldo
//
// Termina con 0 si no hay diferencias, 1 si las hay y 2 si no pudo comparar.
// Sin dependencias: Node 22. Si hay HTTPS_PROXY, se vuelve a lanzar solo con NODE_USE_ENV_PROXY=1
// (necesita Node 22.21 o posterior). Solo lee: no cambia nada en el sitio.
//
// La compilación tiene que salir de la misma versión que se quiere comprobar, por ejemplo:
//   git worktree add --detach ../jenny-publicado 177a4a7
//   cd ../jenny-publicado && npm ci && npm run build      (la carpeta queda en ../jenny-publicado/out)
// netlify.toml y .env.example se leen de al lado de esa carpeta. En Netlify está cargada la variable de la contraseña
// vieja del panel: sin ella al compilar, el código del panel sale distinto (`grep ADMIN_PASS .env.example > .env.local`).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== '1') {
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 2);
}

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values: opcion, positionals } = parseArgs({ allowPositionals: true, options: { informe: { type: 'string' }, guardar: { type: 'string' } } });
if (positionals.length !== 2) {
  console.error('Uso: node scripts/comparar-produccion.mjs <dirección publicada> <carpeta compilada> [--informe archivo.md] [--guardar carpeta]');
  process.exit(2);
}
const SITIO = new URL(positionals[0]);
const LOCAL = resolve(positionals[1]);
const INFORME = resolve(opcion.informe ?? join(RAIZ, 'docs/auditoria/produccion-vs-repositorio.md'));

/** Un archivo de la versión compilada; si no está al lado de la carpeta, el del repositorio. */
const deLaVersion = async (nombre) => readFile(join(LOCAL, '..', nombre), 'utf8').catch(() => readFile(join(RAIZ, nombre), 'utf8')).catch(() => '');

const PAGINAS = [['/', 'index.html'], ['/portfolio/', 'portfolio/index.html'], ['/admin/', 'admin/index.html']];
const TEXTOS = [['/robots.txt', 'robots.txt'], ['/sitemap.xml', 'sitemap.xml']];
// Solo se anota cómo responden: sirve para armar las redirecciones del sitio nuevo.
const DIRECCIONES = ['/portfolio', '/admin', '/index.html', '/index.txt', '/404.html', '/esta-direccion-no-existe'];

// ───────────────────────── red ─────────────────────────

async function pedir(ruta) {
  let url = new URL(ruta, SITIO);
  const saltos = [];
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(45_000), headers: { 'user-agent': 'comparar-produccion' } });
    const destino = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null;
    if (!destino) return { estado: r.status, saltos, cabeceras: r.headers, cuerpo: Buffer.from(await r.arrayBuffer()) };
    await r.arrayBuffer();
    url = new URL(destino, url);
    saltos.push(`${r.status} → ${url.origin === SITIO.origin ? url.pathname : url.href}`);
  }
  throw new Error(`demasiadas redirecciones en ${ruta}`);
}

/** De a cuatro: el sitio es chico y no hace falta apurarlo. */
async function porTandas(lista, tarea) {
  const salida = [];
  for (let i = 0; i < lista.length; i += 4) salida.push(...await Promise.all(lista.slice(i, i + 4).map(tarea)));
  return salida;
}

// ───────────────────────── lectura del HTML ─────────────────────────

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodificar = (t) => t.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (todo, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTIDADES[e] ?? todo));
const etiquetas = (html, nombre) => [...html.matchAll(new RegExp(`<${nombre}\\b((?:"[^"]*"|'[^']*'|[^>"'])*)>`, 'gi'))].map(([, attrs]) =>
  Object.fromEntries([...attrs.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, k, a, b]) => [k.toLowerCase(), decodificar(a ?? b)])));
/** Las direcciones del propio sitio se comparan como rutas, tengan o no el dominio delante. */
const relativa = (href) => { try { const u = new URL(href, SITIO); return u.origin === SITIO.origin ? u.pathname + u.search + u.hash : href; } catch { return href; } };

function leerPagina(html) {
  const metas = etiquetas(html, 'meta');
  const datos = { título: decodificar(html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? ''), idioma: etiquetas(html, 'html')[0]?.lang ?? '' };
  for (const l of etiquetas(html, 'link')) if (l.rel === 'canonical') datos.canonical = l.href;
  for (const m of metas) {
    const clave = m.property ?? m.name;
    if (clave && m.content !== undefined && clave !== 'viewport' && !clave.startsWith('next-')) datos[clave] = datos[clave] ? `${datos[clave]} · ${m.content}` : m.content;
  }
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { aplanar(JSON.parse(json), 'JSON-LD', datos); } catch { datos['JSON-LD'] = 'no se puede leer'; }
  }
  const visible = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|template|svg)\b[\s\S]*?<\/\1>/gi, '').replace(/^[\s\S]*?<body[^>]*>/i, '');
  const textos = decodificar(visible.replace(/<\/?(?:p|div|h\d|li|ul|ol|a|button|section|footer|header|main|nav|figure|figcaption|blockquote|label|span|br)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ''))
    .split('\n').map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const imagenes = [...etiquetas(html, 'img').flatMap((i) => [i.src, ...(i.srcset ?? '').split(',').map((s) => s.trim().split(' ')[0])]), datos['og:image']].filter(Boolean);
  return {
    datos, textos, enlaces: etiquetas(html, 'a').filter((a) => a.href).map((a) => relativa(a.href)),
    imagenes: imagenes.map((s) => { try { return new URL(s, SITIO).pathname; } catch { return null; } }).filter((s) => /\.(jpe?g|png|webp|avif|svg|gif)$/i.test(s ?? '')),
    scripts: [...new Set([...html.matchAll(/\/_next\/static\/[\w./()[\]-]+?\.(?:js|css)/g)].map(([s]) => s))],
    compilacion: html.match(/buildId\\?":\\?"([\w-]+)/)?.[1] ?? '',
  };
}

function aplanar(valor, ruta, salida) {
  if (valor === null || typeof valor !== 'object') { salida[ruta] = String(valor); return; }
  for (const [k, v] of Object.entries(valor)) if (k !== '@context') aplanar(v, `${ruta} › ${k}`, salida);
}

/** Lo que está en una lista y no en la otra. Lo repetido sale una vez, con la cantidad de más. */
function restar(a, b) {
  const saldo = new Map();
  for (const x of a) saldo.set(x, (saldo.get(x) ?? 0) + 1);
  for (const x of b) if (saldo.has(x)) saldo.set(x, saldo.get(x) - 1);
  return [...saldo].filter(([, n]) => n > 0).map(([x, n]) => (n > 1 ? `${x} (${n} veces)` : x));
}

// ───────────────────────── informe ─────────────────────────

const huella = (b) => createHash('sha256').update(b).digest('hex');
const celda = (t) => (t === undefined || t === null || t === '' ? '—' : String(t).replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 300));
const resumen = [];
const detalle = [];
let diferencias = 0;
function anotar(punto, cantidad, texto) {
  diferencias += cantidad;
  resumen.push(`| ${punto} | ${cantidad ? `⚠️ ${texto}` : `✅ ${texto}`} |`);
}
const lista = (titulo, items) => { if (items.length) detalle.push(`**${titulo}**`, '', ...items.slice(0, 60).map((t) => `- ${celda(t)}`), ...(items.length > 60 ? [`- … y ${items.length - 60} más`] : []), ''); };

async function principal() {
  const inicio = await pedir('/');
  if (inicio.estado !== 200) throw new Error(`${SITIO.origin} respondió ${inicio.estado}. Si es de Netlify y dice «Site not available», puede estar pausado por falta de créditos.`);

  // Páginas
  const publicadas = await porTandas(PAGINAS, async ([ruta, archivo]) => {
    const r = await pedir(ruta);
    return { ruta, r, pub: leerPagina(r.cuerpo.toString('utf8')), rep: leerPagina(await readFile(join(LOCAL, archivo), 'utf8')) };
  });
  for (const { ruta, r, pub, rep } of publicadas) {
    if (r.estado !== 200) { anotar(`Página \`${ruta}\``, 1, `respondió ${r.estado}`); continue; }
    const claves = [...new Set([...Object.keys(rep.datos), ...Object.keys(pub.datos)])].filter((k) => pub.datos[k] !== rep.datos[k]);
    const cambios = [
      ['Textos solo en lo publicado', restar(pub.textos, rep.textos)], ['Textos solo en el repositorio', restar(rep.textos, pub.textos)],
      ['Enlaces solo en lo publicado', restar(pub.enlaces, rep.enlaces)], ['Enlaces solo en el repositorio', restar(rep.enlaces, pub.enlaces)],
      ['Imágenes solo en lo publicado', restar(pub.imagenes, rep.imagenes)], ['Imágenes solo en el repositorio', restar(rep.imagenes, pub.imagenes)],
    ];
    const n = claves.length + cambios.reduce((s, [, x]) => s + x.length, 0);
    anotar(`Página \`${ruta}\``, n, n ? `diferencias: ${n}` : `igual: ${pub.textos.length} textos, ${pub.enlaces.length} enlaces, ${pub.imagenes.length} imágenes`);
    if (!n) continue;
    detalle.push(`## Página \`${ruta}\``, '');
    if (claves.length) detalle.push('| Dato | Publicado | Repositorio |', '|---|---|---|', ...claves.map((k) => `| ${celda(k)} | ${celda(pub.datos[k])} | ${celda(rep.datos[k])} |`), '');
    for (const [titulo, items] of cambios) lista(titulo, items);
  }

  // robots y sitemap. La fecha del sitemap es la de compilación: dice de cuándo es lo publicado.
  let compilado = 'no se pudo saber';
  for (const [ruta, archivo] of TEXTOS) {
    const r = await pedir(ruta);
    const limpio = (t) => t.replace(/<lastmod>[^<]*<\/lastmod>\s*/g, '').trim();
    const publicado = r.cuerpo.toString('utf8');
    if (ruta === '/sitemap.xml') compilado = publicado.match(/<lastmod>([^<]*)/)?.[1] ?? compilado;
    const igual = r.estado === 200 && limpio(publicado) === limpio(await readFile(join(LOCAL, archivo), 'utf8'));
    anotar(`\`${ruta}\``, igual ? 0 : 1, igual ? 'igual' : r.estado === 200 ? 'distinto' : `respondió ${r.estado}`);
    if (!igual) detalle.push(`## \`${ruta}\` publicado`, '', '```', publicado.trim().slice(0, 1500), '```', '');
  }

  // Scripts y estilos. El nombre cambia entre compilaciones del mismo código, porque Webpack numera los
  // módulos según la carpeta: se comparan por contenido, sin esos números. Las tipografías de Google también cambian
  // solas: next/font les pone un nombre según lo que Google responde ese día, y Google amplía sus rangos de letras.
  const logico = (s) => s.replace(/-[\da-f]{16}(?=\.js$)/, '').replace(/\/[\da-f]{16}(?=\.css$)/, '/estilos');
  const sinNumeros = (t) => t.replace(/\b\d+(?=:function\()|(?<=\b[\w$]\()\d+(?=\))|(?<=\.bind\([\w$],)\d+(?=\))|(?<=\b\w\.s=)\d+/g, '0')
    .split(/,?0:function\(/).sort().join('\n');
  const sinTipografias = (t) => sinNumeros(t).replace(/(__[A-Za-z_]+_)[\da-f]{6}\b/g, '$1').replace(/unicode-range:[^;}]*/g, 'unicode-range:');
  const literales = (t) => [...t.matchAll(/"((?:[^"\\\n]|\\.){6,400})"/g)]
    .map(([, s]) => s.replace(/\\x([\da-f]{2})|\\u([\da-f]{4})/gi, (_, x, u) => String.fromCharCode(parseInt(x ?? u, 16))));
  const unicos = (campo) => new Map(publicadas.flatMap((p) => p[campo].scripts).map((s) => [logico(s), s]));
  const deProduccion = unicos('pub'), delRepo = unicos('rep');
  const filas = [], imagenesEnScripts = new Set();
  let version = '', soloTipografias = 0;
  const clavePorDefecto = (await deLaVersion('.env.example')).match(/ADMIN_PASS=(\S+)/)?.[1];
  let clave = clavePorDefecto ? 'no está en los scripts públicos' : 'no se revisó: falta .env.example';
  for (const [nombre, ruta] of deProduccion) {
    const pub = (await pedir(ruta)).cuerpo.toString('utf8');
    for (const [img] of pub.matchAll(/\/images\/[\w./-]+\.(?:jpe?g|png|webp|avif|svg)/g)) imagenesEnScripts.add(img);
    version ||= pub.match(/window\.next=\{version:"([^"]+)"/)?.[1] ?? '';
    // Solo se informa si está; la contraseña no se escribe en ningún lado.
    if (clavePorDefecto && pub.includes(clavePorDefecto)) clave = '**está en los scripts públicos**';
    const rep = delRepo.has(nombre) ? await readFile(join(LOCAL, delRepo.get(nombre)), 'utf8').catch(() => null) : null;
    if (rep === null) { filas.push([nombre, 'solo en lo publicado', pub.length, '']); continue; }
    if (pub === rep || sinNumeros(pub) === sinNumeros(rep)) continue;
    if (sinTipografias(pub) === sinTipografias(rep)) { soloTipografias += 1; continue; }
    filas.push([nombre, 'código distinto', pub.length, rep.length]);
    if (!nombre.includes('/admin/')) {
      lista(`Cadenas de \`${nombre}\` solo en lo publicado`, restar(literales(pub), literales(rep)).slice(0, 25));
      lista(`Cadenas de \`${nombre}\` solo en el repositorio`, restar(literales(rep), literales(pub)).slice(0, 25));
    }
  }
  for (const nombre of delRepo.keys()) if (!deProduccion.has(nombre)) filas.push([nombre, 'solo en el repositorio', '', '']);
  anotar('Scripts y estilos', filas.length, filas.length ? `distintos: ${filas.length}` : `mismo código en los ${deProduccion.size}${soloTipografias ? `. En ${soloTipografias} cambia solo el nombre interno de las tipografías de Google` : ''}`);
  if (filas.length) detalle.push('## Scripts y estilos', '', '| Archivo | Resultado | Publicado (caracteres) | Repositorio |', '|---|---|---|---|', ...filas.map((f) => `| ${f.map(celda).join(' | ')} |`), '');

  // Fotos: las que se ven, las que nombran los scripts, las de la carpeta local y las del respaldo.
  const respaldo = JSON.parse(await readFile(join(RAIZ, 'contenido/fotos/respaldo.json'), 'utf8').catch(() => '[]'));
  const porHuella = new Map(respaldo.map((f) => [f.sha256, f.archivo]));
  const enCarpeta = existsSync(join(LOCAL, 'images')) ? (await readdir(join(LOCAL, 'images'), { recursive: true, withFileTypes: true })).filter((d) => d.isFile())
    .map((d) => join(d.parentPath, d.name).slice(LOCAL.length).replaceAll('\\', '/')) : [];
  const rutas = [...new Set([...enCarpeta, ...respaldo.flatMap((f) => f.rutas_anteriores), ...imagenesEnScripts, ...publicadas.flatMap((p) => p.pub.imagenes)])].sort();
  const fotos = await porTandas(rutas, async (ruta) => {
    const r = await pedir(ruta);
    const local = await readFile(join(LOCAL, ruta)).catch(() => null);
    const esImagen = r.estado === 200 && !(r.cabeceras.get('content-type') ?? '').includes('text/html');
    const sha = esImagen ? huella(r.cuerpo) : null;
    const conocida = porHuella.get(sha);
    const foto = /\.svg$/i.test(ruta) ? 'ilustración' : conocida;
    if (esImagen && !foto && opcion.guardar) {
      await mkdir(opcion.guardar, { recursive: true });
      await writeFile(join(opcion.guardar, `${sha.slice(0, 12)}-${basename(ruta)}`), r.cuerpo);
    }
    const igual = esImagen && local !== null && huella(local) === sha;
    return { ruta, igual, publicado: esImagen ? `${r.cuerpo.length} bytes · ${foto ?? '**no está en el respaldo**'}` : `respondió ${r.estado}`,
      repositorio: local ? `${local.length} bytes · ${porHuella.get(huella(local)) ?? 'sin respaldo'}` : 'no existe', nueva: esImagen && !foto };
  });
  const cambiadas = fotos.filter((f) => !f.igual), nuevas = fotos.filter((f) => f.nueva);
  anotar('Fotos e ilustraciones', cambiadas.length, cambiadas.length ? `distintas: ${cambiadas.length} de ${fotos.length}${nuevas.length ? `. **Sin respaldo: ${nuevas.length}**` : ''}` : `las ${fotos.length} tienen la misma huella`);
  if (cambiadas.length) detalle.push('## Fotos', '', '| Dirección | Publicado | Repositorio |', '|---|---|---|', ...cambiadas.map((f) => `| \`${f.ruta}\` | ${f.publicado} | ${f.repositorio} |`), '');

  // Cabeceras: lo que promete netlify.toml contra lo que llega.
  const reglas = (await deLaVersion('netlify.toml')).split('[[headers]]').slice(1).map((b) => ({
    para: b.match(/for\s*=\s*"([^"]+)"/)?.[1] ?? '', valores: [...b.matchAll(/^\s*([\w-]+)\s*=\s*"([^"]*)"\s*$/gm)].filter(([, k]) => k !== 'for').map(([, k, v]) => [k, v]),
  }));
  const muestras = { '/*': '/', '/images/*': fotos.find((f) => f.igual)?.ruta ?? '/images/hero/hero.jpg', '/_next/static/*': [...deProduccion.values()][0] };
  const faltan = [];
  for (const { para, valores } of reglas) {
    if (!muestras[para]) continue;
    const { cabeceras } = await pedir(muestras[para]);
    for (const [k, v] of valores) if ((cabeceras.get(k) ?? '').replace(/\s/g, '') !== v.replace(/\s/g, '')) faltan.push([muestras[para], k, cabeceras.get(k), v]);
  }
  anotar('Cabeceras de `netlify.toml`', faltan.length, faltan.length ? `no coinciden: ${faltan.length}` : 'todas llegan');
  if (faltan.length) detalle.push('## Cabeceras', '', '| Dirección | Cabecera | Publicado | Repositorio |', '|---|---|---|---|', ...faltan.map((f) => `| ${f.map(celda).join(' | ')} |`), '');

  const respuestas = await porTandas(DIRECCIONES, async (ruta) => { const r = await pedir(ruta); return `| \`${ruta}\` | ${[...r.saltos, r.estado].join(' · ')} |`; });
  const interes = ['server', 'strict-transport-security', 'content-security-policy', 'x-robots-tag', 'cache-control', 'age', 'etag', 'x-powered-by'].filter((k) => inicio.cabeceras.get(k));
  const texto = [
    '# Lo publicado contra el repositorio', '',
    `Generado por \`scripts/comparar-produccion.mjs\` el ${new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hourCycle: 'h23' })} (hora de Buenos Aires).`, '',
    diferencias ? `**Diferencias: ${diferencias}.** Lo publicado no es exactamente esta compilación.` : '**Sin diferencias.** Lo publicado corresponde a esta compilación.', '',
    '| Punto | Resultado |', '|---|---|', ...resumen, '',
    '| Dato de lo publicado | Valor |', '|---|---|',
    `| Dirección | ${SITIO.href} |`, `| Fecha de compilación (sale del sitemap) | ${compilado} |`, `| Versión de Next.js | ${version || 'no se pudo saber'} |`,
    `| Identificador de compilación | ${publicadas[0].pub.compilacion || '—'} |`,
    `| WhatsApp de los enlaces | ${[...new Set(publicadas.flatMap((p) => p.pub.enlaces).map((e) => e.match(/wa\.me\/(\d+)/)?.[1]).filter(Boolean))].join(', ') || 'ninguno'} |`,
    `| Contraseña de ejemplo del panel (\`.env.example\`) | ${clave} |`,
    `| Medición de Google | ${[...new Set(publicadas.flatMap((p) => p.r.cuerpo.toString('utf8').match(/\b(?:G|AW|GTM)-[A-Z\d]{6,}\b/g) ?? []))].join(', ') || 'ninguna'} |`,
    ...interes.map((k) => `| \`${k}\` | ${celda(inicio.cabeceras.get(k))} |`), '',
    '| Dirección | Cómo responde |', '|---|---|', ...respuestas, '', ...detalle,
  ].join('\n');
  await mkdir(dirname(INFORME), { recursive: true });
  await writeFile(INFORME, `${texto.trimEnd()}\n`);
  console.log(`${diferencias ? `Diferencias: ${diferencias}` : 'Sin diferencias'}. Informe: ${INFORME}`);
  process.exitCode = diferencias ? 1 : 0;
}

principal().catch((error) => {
  console.error(`No se pudo comparar: ${error.message}${error.cause ? ` (${error.cause.message ?? error.cause.code})` : ''}`);
  process.exitCode = 2;
});
