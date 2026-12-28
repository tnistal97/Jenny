// Convierte la descarga oficial de Instagram (formato JSON, ya descomprimida) en un inventario para revisar.
//
//   node scripts/instagram/importar.mjs <carpeta> [--salida <carpeta>] [--cuenta jennyrojas.makeup]
//        [--desde 2026-06-24] [--archivadas] [--sin-fotos]
//
// Deja inventario.csv (mismas columnas que docs/contenido/inventario-instagram.csv) e inventario.json.
// Por defecto escribe al lado de la carpeta descargada, fuera del repositorio.
//
// - No publica nada: todo sale con autorización «pendiente» y publicar: false.
// - Solo abre los archivos de publicaciones y reels. No lee mensajes, contactos ni datos de la cuenta,
//   y descarta la ubicación y los datos del teléfono que trae cada foto.
// - `sharp` hace falta para saber si una foto ya está en la web. Se busca en la carpeta desde donde se
//   llama y en este repositorio; si no aparece, el inventario sale igual, sin esa comparación.

import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const COLUMNAS = [
  'fecha', 'publicación original', 'cuenta', 'tipo de trabajo', 'créditos profesionales', 'imágenes disponibles',
  'calidad', 'estado de autorización', 'categoría recomendada', 'ya aparece en la web',
  'conviene incorporar o reemplazar', 'notas',
];

// ── Texto ────────────────────────────────────────────────────────────────────────────────────────────

/** La descarga guarda los bytes UTF-8 como si fueran Latin-1 («MÃ¡s» por «Más»). Lo que ya está bien no se toca. */
export function corregirTexto(texto) {
  if (typeof texto !== 'string') return '';
  if (!/[\u0080-\u00ff]/.test(texto) || /[^\u0000-\u00ff]/.test(texto)) return texto;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(texto, 'latin1'));
  } catch {
    return texto;
  }
}

const unicos = (lista) => [...new Set(lista)];
const cantidad = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

/** Cuentas nombradas en el texto. No confunde un correo electrónico con una mención. */
export const menciones = (texto) =>
  unicos([...texto.matchAll(/(?<![\w.])@([a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?)/gi)].map((m) => `@${m[1].toLowerCase()}`));

export const etiquetas = (texto) =>
  unicos([...texto.matchAll(/(?<![\p{L}\p{N}_&])#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase()));

// ── Créditos ─────────────────────────────────────────────────────────────────────────────────────────

// En cada oficio, las formas largas van antes que las cortas para que se lean enteras.
const ROLES = [
  ['maquillaje', String.raw`make(?:\s*-?\s*up)?(?:\s+(?:artist|by))?|muah?|maquillaje|maquilladora?|maquill[oó]|💄`],
  ['cejas', String.raw`(?:eye)?brows?(?:\s+artist)?|cejas`],
  ['peinado', String.raw`hair(?:\s*(?:styl(?:e|ing|ist)|artist))?|muah|pelo|cabello|peinad(?:o|ora?)|💇`],
  ['fotografía', String.raw`photograph(?:y|er)|photos?|ph|fot[oó]graf(?:[ií]a|[oa])|fotos?|📸|📷`],
  ['video', String.raw`v[ií]deo(?:graf[ií]a)?|film(?:maker|ing)?|🎥|🎬`],
  ['estilismo', String.raw`styl(?:ing|ist)|estilis(?:mo|ta)|vestuario|👗`],
  ['uñas', String.raw`nails?|u[ñn]as|💅`],
  ['retratada', String.raw`model[oa]?|talent(?:o)?|musa|muse`],
  ['dirección', String.raw`direcci[oó]n(?:\s+(?:creativa|de\s+arte))?|(?:art|creative)\s+direct(?:ion|or)`],
  ['producción', String.raw`producci[oó]n(?:\s+(?:general|ejecutiva))?|produc(?:er|tora)`],
  ['marca', String.raw`marca|brand|cliente|vestido|outfit|joyas|accesorios`],
  ['lugar', String.raw`estudio|studio|locaci[oó]n|location|lugar|📍`],
];
const UN_ROL = `(?:${ROLES.map(([, patron]) => patron).join('|')})`;
const TONO = String.raw`(?:[\u{1F3FB}-\u{1F3FF}])?(?:\u200d[\u2640\u2642])?\uFE0F?`;
const LISTA_ROLES = String.raw`${UN_ROL}${TONO}(?:\s*(?:[&+/,|]|\by\b|\band\b)\s*${UN_ROL}${TONO})*`;
const CUENTA = String.raw`@[a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?`;
const ROL_Y_CUENTAS = new RegExp(
  String.raw`(?<![\p{L}\p{N}@#_.])(${LISTA_ROLES})\s*(?:by|por|de|x)?\s*[:\-–—|·•.>»→➡\uFE0F]*\s*(${CUENTA}(?:\s*(?:[,&+/]|\by\b|\band\b)?\s*${CUENTA})*)`, 'giu');
const CUENTA_Y_ROL = new RegExp(String.raw`(${CUENTA})\s*\(\s*(${LISTA_ROLES})\s*\)`, 'giu');
const ROL_Y_NOMBRE = new RegExp(String.raw`^\s*(${LISTA_ROLES})\s*[:–—-]\s*([\p{L}'’.]+(?:\s+[\p{L}'’.]+){0,4})\s*$`, 'iu');

const rolesDe = (texto) => ROLES
  .map(([rol, patron]) => [rol, texto.search(new RegExp(String.raw`(?<![\p{L}])(?:${patron})(?![\p{L}])`, 'iu'))])
  .filter(([, donde]) => donde >= 0)
  .sort((a, b) => a[1] - b[1])
  .map(([rol]) => rol);

/**
 * Créditos escritos en el texto: «Pelo: @x», «MUA + hair @x», «📸 @x», «@x (styling)», «Fotografía: Nombre Apellido».
 * Con varios oficios y varias cuentas juntas («maquillaje y pelo @x @y») no se sabe quién hizo qué: queda como dudoso.
 */
export function creditosDelTexto(texto) {
  const hallados = [];
  const sumar = (roles, cuentas, nombre = null) => {
    const dudoso = roles.length > 1 && cuentas.length > 1;
    for (const cuenta of cuentas) {
      for (const rol of roles) {
        if (hallados.some((c) => c.rol === rol && c.cuenta === cuenta && c.nombre === nombre)) continue;
        hallados.push({ rol, nombre, cuenta, verificado: false, fuente: 'texto de la publicación', ...(dudoso && { dudoso }) });
      }
    }
  };
  for (const linea of texto.split(/\r?\n/)) {
    for (const [, roles, cuentas] of linea.matchAll(ROL_Y_CUENTAS)) sumar(rolesDe(roles), menciones(cuentas));
    for (const [, cuenta, roles] of linea.matchAll(CUENTA_Y_ROL)) sumar(rolesDe(roles), menciones(cuenta));
    const conNombre = linea.includes('@') ? null : linea.match(ROL_Y_NOMBRE);
    if (conNombre && /^\p{Lu}/u.test(conNombre[2])) sumar(rolesDe(conNombre[1]), [null], conNombre[2].trim());
  }
  return hallados;
}

// ── Categoría ────────────────────────────────────────────────────────────────────────────────────────

const CATEGORIAS = [
  ['editorial', /\b(editorial|producci[oó]n|campa[ñn]a|campaign|revista|magazine|lookbook|desfile|runway|fashion)\b/iu],
  ['novias', /\b(novias?|bride|bridal|casamiento|boda|wedding)\b/iu],
  ['social', /\b(noche|fiesta|evento|gala|cumple(?:años)?|quince|alfombra|premios|party|night)\b/iu],
  ['proceso', /\b(proceso|backstage|detr[aá]s de escena|bts|paso a paso|tutorial|grwm|get ready)\b/iu],
  ['cejas', /\b(cejas?|brows?|laminado)\b/iu],
  ['peinado', /\b(peinado|ondas|recogido|brushing|hairstyle)\b/iu],
];

/** Propuesta para ahorrar tiempo, nunca una decisión: dice en qué palabra se apoyó. */
export function proponerCategoria(texto, creditos = []) {
  const sinCuentas = texto.replace(/@[\w.]+/g, ' ').replace(/#/g, ' ');
  const roles = new Set(creditos.map((c) => c.rol));
  if (roles.has('fotografía') && (roles.has('estilismo') || roles.has('producción'))) {
    return { propuesta: 'editorial', motivo: 'acredita fotografía y estilismo o producción' };
  }
  for (const [propuesta, patron] of CATEGORIAS) {
    const palabra = sinCuentas.match(patron)?.[0];
    if (palabra) return { propuesta, motivo: `el texto dice «${palabra.toLowerCase()}»` };
  }
  return { propuesta: 'beauty', motivo: 'sin pistas en el texto' };
}

// ── Fechas y enlaces ─────────────────────────────────────────────────────────────────────────────────

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** El código corto de una publicación lleva adentro el momento en que se creó. */
export function fechaDelCodigo(codigo) {
  const id = [...codigo.slice(0, 11)].reduce((n, letra) => n * 64n + BigInt(ALFABETO.indexOf(letra)), 0n);
  return new Date(Number((id >> 23n) + 1314220021721n));
}

const codigoDe = (url) => url?.match(/\/(?:p|reel|tv)\/([\w-]{11})/)?.[1] ?? null;
const diaLocal = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });

/** La descarga no trae el enlace. Si ya conocemos uno de esa misma hora, se lo asignamos. */
export function enlaceConocido(fecha, enlaces, minutos = 10) {
  const cerca = enlaces
    .map((e) => ({ ...e, distancia: Math.abs(e.fecha - fecha) }))
    .sort((a, b) => a.distancia - b.distancia)[0];
  return cerca && cerca.distancia <= minutos * 60_000 ? cerca : null;
}

// ── Lectura de la descarga ───────────────────────────────────────────────────────────────────────────

const ES_VIDEO = /\.(mp4|mov|m4v|webm)$/i;
const ES_IMAGEN = /\.(jpe?g|png|webp|heic|avif)$/i;

async function listar(raiz) {
  const entradas = await readdir(raiz, { recursive: true, withFileTypes: true });
  return entradas
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath ?? e.path, e.name))
    .filter((ruta) => !ruta.includes('__MACOSX'));
}

/** «…/part_2/media/posts/x.jpg» → «media/posts/x.jpg», que es como lo nombra la descarga. */
const claveDeMedio = (raiz, ruta) => {
  const partes = relative(raiz, ruta).split(sep);
  const i = partes.indexOf('media');
  return i < 0 ? null : partes.slice(i).join('/');
};

const primeraLista = (datos) => (Array.isArray(datos) ? datos : Object.values(datos ?? {}).find(Array.isArray) ?? []);

/** Una entrada del formato clásico (posts_1.json, reels.json). La fecha y el texto a veces solo están en el primer medio. */
export function leerEntrada(entrada, origen) {
  const medios = (entrada.media ?? (entrada.uri ? [entrada] : [])).filter((m) => typeof m?.uri === 'string');
  const segundos = entrada.creation_timestamp
    || Math.min(...medios.map((m) => m.creation_timestamp).filter((n) => Number.isFinite(n) && n > 0));
  const fotosYVideos = medios.map((m) => m.uri).filter((uri) => ES_VIDEO.test(uri) || ES_IMAGEN.test(uri));
  return {
    fecha: Number.isFinite(segundos) ? new Date(segundos * 1000) : null,
    texto: corregirTexto(entrada.title || medios.find((m) => m.title)?.title || ''),
    medios: fotosYVideos,
    tipo: tipoDe(fotosYVideos, origen),
    origen,
  };
}

const tipoDe = (medios, origen) => {
  if (origen === 'reels') return 'reel';
  if (medios.length > 1) return 'carrusel';
  return ES_VIDEO.test(medios[0] ?? '') ? 'reel' : 'foto';
};

/** Formato nuevo (posts.json, «label_values»): respaldo para cuando no viene posts_1.json. */
export function leerEntradaNueva(entrada) {
  const uris = [];
  const valores = [];
  (function recorrer(nodo) {
    if (Array.isArray(nodo)) return nodo.forEach(recorrer);
    if (!nodo || typeof nodo !== 'object') return undefined;
    if (typeof nodo.uri === 'string') uris.push(nodo.uri);
    if (typeof nodo.label === 'string' && typeof nodo.value === 'string') {
      valores.push([corregirTexto(nodo.label), corregirTexto(nodo.value)]);
    }
    return Object.values(nodo).forEach(recorrer);
  })(entrada);
  const conNombre = valores.find(([nombre]) => /^(caption|title|t[ií]tulo|pie de foto|texto|descripci[oó]n)$/i.test(nombre));
  const masLargo = valores.map(([, v]) => v).filter((v) => /\s/.test(v) && !/^https?:/.test(v)).sort((a, b) => b.length - a.length)[0];
  const medios = unicos(uris).filter((uri) => ES_VIDEO.test(uri) || ES_IMAGEN.test(uri));
  return {
    fecha: entrada.timestamp ? new Date(entrada.timestamp * 1000) : null,
    texto: conNombre?.[1] ?? masLargo ?? '',
    medios,
    tipo: tipoDe(medios, 'publicaciones'),
    origen: 'publicaciones',
  };
}

export async function leerDescarga(carpeta, { archivadas = false } = {}) {
  const raiz = resolve(carpeta);
  const info = await stat(raiz).catch(() => null);
  if (!info) throw new Error(`No existe ${raiz}`);
  if (!info.isDirectory()) throw new Error('Eso es un archivo. Descomprimí el .zip y pasá la carpeta.');

  const archivos = await listar(raiz);
  const llamados = (patron) => archivos.filter((a) => patron.test(basename(a))).sort();
  const abrir = async (ruta) => JSON.parse(await readFile(ruta, 'utf8'));
  const clasicos = llamados(/^posts_\d+\.json$/);
  const nuevos = clasicos.length ? [] : llamados(/^posts\.json$/);
  const entradas = [];
  const avisos = [];

  for (const ruta of clasicos) for (const e of primeraLista(await abrir(ruta))) entradas.push(leerEntrada(e, 'publicaciones'));
  for (const ruta of nuevos) {
    const datos = await abrir(ruta);
    for (const e of Array.isArray(datos) ? datos : [datos]) entradas.push(leerEntradaNueva(e));
    avisos.push('Se usó posts.json: en ese formato las fechas viejas y el orden de los carruseles no son confiables.');
  }
  for (const ruta of llamados(/^(reels|igtv_videos)\.json$/)) {
    for (const e of primeraLista(await abrir(ruta))) entradas.push(leerEntrada(e, 'reels'));
  }
  let sinIncluir = 0;
  for (const ruta of llamados(/^archived_posts\.json$/)) {
    const lista = primeraLista(await abrir(ruta));
    if (archivadas) for (const e of lista) entradas.push(leerEntrada(e, 'archivadas'));
    else sinIncluir += lista.length;
  }
  if (sinIncluir) avisos.push(`Quedó afuera: ${cantidad(sinIncluir, 'publicación archivada', 'publicaciones archivadas')} (con --archivadas se suman).`);

  if (!entradas.length) {
    throw new Error(llamados(/^(posts(_\d+)?|reels)\.html$/).length
      ? 'La descarga vino en HTML. Hay que pedirla de nuevo eligiendo el formato JSON.'
      : 'No encontré publicaciones (posts_1.json o reels.json). ¿Pediste «Publicaciones» y «Reels» en la descarga?');
  }

  // Se busca cada medio por su nombre dentro de la carpeta: una ruta rara nunca sale de ella.
  const indice = new Map(archivos.map((a) => [claveDeMedio(raiz, a), a]));
  const vistas = new Set();
  const publicaciones = entradas.filter((e) => {
    const clave = e.medios[0] ?? `${e.fecha?.getTime()}-${e.texto}`;
    return vistas.has(clave) ? false : vistas.add(clave);
  }).sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));
  return { raiz, publicaciones, indice, avisos };
}

// ── Comparación de fotos ─────────────────────────────────────────────────────────────────────────────

/** Busca `sharp` donde se llama al script (el sitio o el showroom) y después en este repositorio. */
export function cargarSharp() {
  for (const base of [join(process.cwd(), 'package.json'), fileURLToPath(import.meta.url)]) {
    try {
      return createRequire(base)('sharp');
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  }
  return null;
}

const LADO = 32;
const COSENOS = Array.from({ length: 8 }, (_, u) =>
  Array.from({ length: LADO }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / (2 * LADO))));

/** Huella de 128 bits: 64 de frecuencias (forma general) y 64 de gradiente (bordes). Resiste cambios de tamaño y compresión. */
async function huella(imagen) {
  const gris = await imagen.clone().greyscale().resize(LADO, LADO, { fit: 'fill' }).raw().toBuffer();
  const frecuencias = [];
  for (let v = 0; v < 8; v += 1) {
    for (let u = 0; u < 8; u += 1) {
      let suma = 0;
      for (let y = 0; y < LADO; y += 1) for (let x = 0; x < LADO; x += 1) suma += gris[y * LADO + x] * COSENOS[u][x] * COSENOS[v][y];
      frecuencias.push(suma);
    }
  }
  const mediana = [...frecuencias.slice(1)].sort((a, b) => a - b)[31];
  const chica = await imagen.clone().greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  const bordes = Array.from({ length: 64 }, (_, i) => chica[i + Math.floor(i / 8)] > chica[i + Math.floor(i / 8) + 1]);
  return Uint8Array.from([...frecuencias.map((f) => f > mediana), ...bordes], Number);
}

const distancia = (a, b) => a.reduce((n, bit, i) => n + (bit ^ b[i]), 0);

// Medido con las doce fotos: la misma imagen achicada, recomprimida, girada o recortada queda en 12 o menos; dos distintas, en 39 o más.
const IGUAL = 16;
const PARECIDA = 28;

async function achicar(sharp, archivo) {
  const { data, info } = await sharp(archivo).rotate().resize(480, 480, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, raw: { width: info.width, height: info.height, channels: info.channels } };
}

/** Huellas de una foto de la web en sus cuatro giros y en los recortes que hace Instagram (4:5, 3:4 y 1:1). */
async function huellasDeLaWeb(sharp, archivo) {
  const { data, raw } = await achicar(sharp, archivo);
  const huellas = [];
  for (const giro of [0, 90, 180, 270]) {
    const { data: girada, info } = await sharp(data, { raw }).rotate(giro).raw().toBuffer({ resolveWithObject: true });
    const medidas = { width: info.width, height: info.height, channels: info.channels };
    const cortes = [[info.width, info.height], ...[4 / 5, 3 / 4, 1].map((p) => (info.width / info.height > p
      ? [Math.round(info.height * p), info.height] : [info.width, Math.round(info.width / p)]))];
    for (const [width, height] of cortes) {
      const caja = { left: Math.floor((info.width - width) / 2), top: Math.floor((info.height - height) / 2), width, height };
      const { data: corte, info: c } = await sharp(girada, { raw: medidas }).extract(caja).raw().toBuffer({ resolveWithObject: true });
      huellas.push(await huella(sharp(corte, { raw: { width: c.width, height: c.height, channels: c.channels } })));
    }
  }
  return huellas;
}

export async function indexarWeb(sharp, carpeta) {
  const nombres = (await readdir(carpeta)).filter((n) => ES_IMAGEN.test(n)).sort();
  const fotos = [];
  for (const nombre of nombres) {
    const { width, height } = await sharp(join(carpeta, nombre)).metadata();
    fotos.push({ id: nombre.split('-')[0], nombre, lado: Math.max(width, height), huellas: await huellasDeLaWeb(sharp, join(carpeta, nombre)) });
  }
  return fotos;
}

export async function compararConLaWeb(sharp, archivo, web) {
  const { data, raw } = await achicar(sharp, archivo);
  const propia = await huella(sharp(data, { raw }));
  const [mejor] = web
    .map((foto) => ({ foto: foto.id, lado: foto.lado, distancia: Math.min(...foto.huellas.map((h) => distancia(propia, h))) }))
    .sort((a, b) => a.distancia - b.distancia);
  if (!mejor || mejor.distancia > PARECIDA) return { estado: 'no', foto: null, distancia: mejor?.distancia ?? null };
  return { estado: mejor.distancia <= IGUAL ? 'sí' : 'posible', ...mejor };
}

/** Lo de cada medio, resumido por publicación: un carrusel puede estar en la web solo en parte. */
function resumirComparacion(medios) {
  const con = (estado) => medios.filter((m) => m.enLaWeb.estado === estado);
  const [iguales, dudosas, nuevas] = ['sí', 'posible', 'no'].map(con);
  let estado = 'sin comparar';
  if (iguales.length) estado = dudosas.length || nuevas.length ? 'en parte' : 'sí';
  else if (dudosas.length) estado = 'posible';
  else if (nuevas.length) estado = 'no';
  return {
    estado,
    fotos: unicos([...iguales, ...dudosas].map((m) => m.enLaWeb.foto)),
    nuevas: nuevas.length,
    // Copias al menos un 10 % más grandes que la que hoy tiene el sitio.
    reemplaza: iguales.filter((m) => Math.max(m.ancho, m.alto) > m.enLaWeb.lado * 1.1).map((m) => m.enLaWeb.foto),
  };
}

// ── Inventario ───────────────────────────────────────────────────────────────────────────────────────

export async function armarInventario(carpeta, opciones = {}) {
  const {
    cuenta = 'jennyrojas.makeup', desde = null, archivadas = false, sharp = null,
    originales = join(REPO, 'contenido/fotos/originales'), catalogo = join(REPO, 'contenido/fotos/catalogo.json'),
  } = opciones;
  const propia = `@${cuenta.replace(/^@/, '').toLowerCase()}`;
  const { publicaciones, indice, avisos } = await leerDescarga(carpeta, { archivadas });
  const fichas = JSON.parse(await readFile(catalogo, 'utf8').catch(() => '[]'));
  const enlaces = fichas
    .filter((f) => f.publicacion?.cuenta?.toLowerCase() === propia && codigoDe(f.publicacion.url))
    .map((f) => ({ url: f.publicacion.url, foto: f.id, fecha: fechaDelCodigo(codigoDe(f.publicacion.url)) }));
  const web = sharp ? await indexarWeb(sharp, originales) : null;
  if (!sharp) avisos.push('Sin comparar con la web: falta `sharp` o se pidió --sin-fotos.');

  const inventario = [];
  for (const p of publicaciones) {
    if (desde && p.fecha && diaLocal.format(p.fecha) < desde) continue;
    const creditos = creditosDelTexto(p.texto);
    const medios = [];
    for (const uri of p.medios) {
      const archivo = indice.get(uri) ?? null;
      const medio = { archivo: uri, tipo: ES_VIDEO.test(uri) ? 'video' : 'foto', incluido: Boolean(archivo), ancho: null, alto: null, enLaWeb: { estado: 'sin comparar' } };
      if (archivo && web && medio.tipo === 'foto') {
        try {
          const { width, height, orientation = 1 } = await sharp(archivo).metadata();
          [medio.ancho, medio.alto] = orientation > 4 ? [height, width] : [width, height];
          medio.enLaWeb = await compararConLaWeb(sharp, archivo, web);
        } catch {
          medio.enLaWeb = { estado: 'no se pudo leer' };
        }
      }
      medios.push(medio);
    }
    const conocido = p.fecha ? enlaceConocido(p.fecha, enlaces) : null;
    const dePeinado = creditos.filter((c) => c.rol === 'peinado');
    const notas = [];
    if (!p.fecha) notas.push('sin fecha en la descarga');
    if (creditos.some((c) => c.dudoso)) notas.push('créditos ambiguos: revisar quién hizo qué');
    if (dePeinado.some((c) => c.cuenta !== propia)) notas.push('el peinado es de otra persona: no usar para vender peinado');
    if (!creditos.some((c) => c.rol === 'maquillaje')) notas.push('el texto no acredita el maquillaje: confirmar con Jenny');
    if (!creditos.some((c) => c.rol === 'fotografía')) notas.push('falta el crédito de fotografía');
    if (medios.some((m) => !m.incluido)) notas.push('hay archivos que no vinieron en la descarga');
    if (p.origen === 'archivadas') notas.push('Jenny la archivó: no usar sin preguntarle');

    inventario.push({
      id: createHash('sha256').update(p.medios[0] ?? `${p.fecha?.toISOString()}${p.texto}`).digest('hex').slice(0, 10),
      fecha: p.fecha?.toISOString() ?? null,
      dia: p.fecha ? diaLocal.format(p.fecha) : null,
      cuenta: propia,
      publicacion: conocido?.url ?? null,
      tipo: p.tipo,
      texto: p.texto,
      menciones: menciones(p.texto),
      etiquetas: etiquetas(p.texto),
      creditos,
      serviciosDeJenny: unicos(creditos.filter((c) => c.cuenta === propia && !c.dudoso).map((c) => c.rol)),
      categoria: proponerCategoria(p.texto, creditos),
      medios,
      enLaWeb: resumirComparacion(medios),
      autorizacion: 'pendiente',
      publicar: false,
      notas,
    });
  }
  return { cuenta: propia, total: inventario.length, avisos, publicaciones: inventario };
}

/** Una celda de CSV. Lo que empieza con =, +, - o @ se marca como texto para que la planilla no lo tome por una fórmula. */
export function celda(valor) {
  const texto = String(valor ?? '');
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  return /[",\n\r]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
}

function filaDe(p) {
  const fotos = p.medios.filter((m) => m.tipo === 'foto');
  const videos = p.medios.length - fotos.length;
  const contenido = [fotos.length && cantidad(fotos.length, 'foto', 'fotos'), videos && cantidad(videos, 'video', 'videos')]
    .filter(Boolean).join(' y ') || 'sin archivos';
  const mayor = [...fotos].sort((a, b) => (b.ancho ?? 0) - (a.ancho ?? 0))[0];
  const web = p.enLaWeb;
  const conviene = {
    sí: 'ya está',
    'en parte': `decidir si se suma lo que falta de este trabajo: ${cantidad(web.nuevas, 'foto', 'fotos')}`,
    posible: 'comparar a ojo',
  }[web.estado] ?? 'a decidir con Jenny';
  const resumen = p.texto.replace(/\s+/g, ' ').trim();
  return [
    p.dia,
    p.publicacion,
    p.cuenta.slice(1),
    p.serviciosDeJenny.join(' y ') || 'a confirmar',
    p.creditos.map((c) => `${c.rol}: ${c.cuenta ?? c.nombre}`).join(' · '),
    p.tipo === 'foto' ? contenido : `${p.tipo}: ${contenido}`,
    mayor?.ancho ? `${mayor.ancho}×${mayor.alto} px` : '',
    p.autorizacion,
    `${p.categoria.propuesta} (${p.categoria.motivo})`,
    web.fotos.length ? `${web.estado} (${web.fotos.join(', ')})` : web.estado,
    [conviene, web.reemplaza.length && `reemplazar ${web.reemplaza.join(', ')}: esta copia es más grande`].filter(Boolean).join('; '),
    [...p.notas, resumen && `texto: ${resumen.length > 140 ? `${resumen.slice(0, 139)}…` : resumen}`].filter(Boolean).join('; '),
  ];
}

export const aCsv = (inventario) =>
  // La marca inicial hace que Excel abra bien los acentos.
  `\uFEFF${[COLUMNAS, ...inventario.publicaciones.map(filaDe)].map((fila) => fila.map(celda).join(',')).join('\r\n')}\r\n`;

// ── Uso desde la terminal ────────────────────────────────────────────────────────────────────────────

async function principal(argumentos) {
  const opcion = (nombre) => {
    const i = argumentos.indexOf(`--${nombre}`);
    return i < 0 ? undefined : argumentos[i + 1];
  };
  const conValor = new Set(['salida', 'cuenta', 'desde', 'originales', 'catalogo'].map((n) => argumentos.indexOf(`--${n}`) + 1).filter((i) => i > 0));
  const carpeta = argumentos.find((a, i) => !a.startsWith('--') && !conValor.has(i));
  if (!carpeta) {
    console.log('Uso: node scripts/instagram/importar.mjs <carpeta descomprimida> [--salida <carpeta>] [--cuenta <usuario>] [--desde AAAA-MM-DD] [--archivadas] [--sin-fotos]');
    process.exitCode = 1;
    return;
  }
  const salida = resolve(opcion('salida') ?? `${resolve(carpeta)}-inventario`);
  const sharp = argumentos.includes('--sin-fotos') ? null : cargarSharp();
  const definidas = Object.fromEntries(['cuenta', 'desde', 'originales', 'catalogo'].map((n) => [n, opcion(n)]).filter(([, v]) => v));
  const inventario = await armarInventario(carpeta, { ...definidas, archivadas: argumentos.includes('--archivadas'), sharp });

  await mkdir(salida, { recursive: true });
  await writeFile(join(salida, 'inventario.json'), `${JSON.stringify(inventario, null, 2)}\n`);
  await writeFile(join(salida, 'inventario.csv'), aCsv(inventario));

  const contar = (estado) => inventario.publicaciones.filter((p) => p.enLaWeb.estado === estado).length;
  console.log(`${cantidad(inventario.total, 'publicación', 'publicaciones')} en ${salida}`);
  if (sharp) console.log(`Ya están en la web: ${contar('sí')} · en parte: ${contar('en parte')} · para comparar a ojo: ${contar('posible')} · nuevas: ${contar('no')}`);
  for (const aviso of inventario.avisos) console.log(`Aviso: ${aviso}`);
  console.log('Nada se publicó: todas quedan con autorización pendiente.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
