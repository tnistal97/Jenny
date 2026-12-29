// Genera los tamaños de cada foto y de cada encuadre que usa el sitio.
//
//   node scripts/fotos/variantes.mjs --salida public/fotos --formatos avif,webp [--anchos 480,800,1200,1800]
//     --indice archivo    dónde dejar el índice (si no, indice.json dentro de la salida)
//     --cache carpeta     lo ya hecho en una compilación anterior
//     --publicar carpeta  copia ahí solo lo que puede ver el público: en producción, las fotos con permiso
//
// Encuadres: la foto entera, los recortes de contenido/fotos/catalogo.json y los acercamientos que pide cada
// trabajo en contenido/proyectos.json. Los originales no se tocan, nunca se agranda una foto y no se aplica
// ningún filtro: solo se corta, se achica y se comprime.
//
// El nombre de cada archivo lleva la huella de lo que lo produce (original, encuadre, ancho y compresión): si ya
// existe, no se vuelve a hacer. Deja un índice con medidas, archivos, texto alternativo y un color de espera por
// imagen.

import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// `sharp` sale del proyecto desde donde se llama: el sitio o el showroom.
const sharp = createRequire(join(process.cwd(), 'package.json'))('sharp');

const RAIZ = resolve(fileURLToPath(import.meta.url), '../../..');
const opcion = (nombre, defecto) => {
  const i = process.argv.indexOf(`--${nombre}`);
  return i > 0 ? process.argv[i + 1] : defecto;
};
const salida = resolve(process.cwd(), opcion('salida', 'public/fotos'));
const archivoIndice = resolve(process.cwd(), opcion('indice', join(salida, 'indice.json')));
const carpeta = (nombre) => { const v = opcion(nombre, null); return v && resolve(process.cwd(), v); };
const [cache, publicar] = [carpeta('cache'), carpeta('publicar')];
const formatos = opcion('formatos', 'avif,webp').split(',');
const anchos = opcion('anchos', '480,800,1200,1800').split(',').map(Number);

// 4:4:4: el submuestreo de color ensucia el borde de los labios y las sombras saturadas. En AVIF, el esfuerzo 3
// pesa casi lo mismo que el 4 y tarda la quinta parte.
const AJUSTES = {
  avif: { quality: 60, effort: 3, chromaSubsampling: '4:4:4' },
  webp: { quality: 84, effort: 5, smartSubsample: true },
  jpg: { quality: 84, mozjpeg: true },
};
const CODIFICAR = { avif: (s) => s.avif(AJUSTES.avif), webp: (s) => s.webp(AJUSTES.webp), jpg: (s) => s.jpeg(AJUSTES.jpg) };

const leer = (ruta) => readFile(join(RAIZ, ruta), 'utf8');
const catalogo = JSON.parse(await leer('contenido/fotos/catalogo.json'));
const { proyectos: todos, matriz, fotos: fichas } = JSON.parse(await leer('contenido/proyectos.json'));
// Sin nadie que diga que el trabajo es de Jenny, no se publica ni se generan sus archivos. El original sigue guardado.
const proyectos = todos.filter((p) => p.respaldo !== 'ninguno');
// También las que elige una página, como la portada, aunque no sean de ningún trabajo.
const enPaginas = new Set(Object.values(JSON.parse(await leer('contenido/textos.json')).paginas).flatMap((p) => Object.values(p.photos)).filter(Boolean).map((f) => f.photoId));
const fotos = catalogo.filter((f) => f.autorizacion !== 'no-usar' && (enPaginas.has(f.id) || proyectos.some((p) => p.fotos.some((x) => x.id.toLowerCase() === f.id))));
await mkdir(salida, { recursive: true });
/** Deja `destino` con exactamente esos archivos de `origen`. */
async function espejar(origen, destino, nombres) {
  await mkdir(destino, { recursive: true });
  const hay = new Set(await readdir(destino));
  await Promise.all(nombres.filter((n) => !hay.has(n)).map((n) => copyFile(join(origen, n), join(destino, n))));
  const van = new Set(nombres);
  await Promise.all([...hay].filter((n) => !van.has(n)).map((n) => rm(join(destino, n), { recursive: true })));
}
if (cache) {
  const [hechas, guardadas] = [new Set(await readdir(salida)), await readdir(cache).catch(() => [])];
  await Promise.all(guardadas.filter((n) => !hechas.has(n)).map((n) => copyFile(join(cache, n), join(salida, n))));
}
const existentes = new Set(await readdir(salida));

/** De fracciones de 0 a 1 a píxeles de la foto derecha. */
const enPixeles = ([x, y, ancho, alto], foto) => ({ x: x * foto.ancho, y: y * foto.alto, ancho: ancho * foto.ancho, alto: alto * foto.alto });

/** Encuadres de una foto: los del catálogo, los detalles de sus trabajos y los de la comparación por rasgo. */
function vistasDe(foto) {
  const id = foto.id.toUpperCase();
  // «completa» es el encuadre más amplio que se puede mostrar: en dos fotos deja afuera una marca o un nombre.
  const publicable = fichas?.[id]?.publicable;
  const vistas = [{ id: 'completa', nombre: 'Foto entera', alt: foto.alt, ...(publicable ? enPixeles(publicable, foto) : { x: 0, y: 0, ancho: foto.ancho, alto: foto.alto }) }];
  // Un recorte con condición («solo si el peinado es suyo») no se genera hasta que alguien la confirme.
  for (const r of foto.recortes ?? []) if (!r.condicion) vistas.push(r);
  // Las tapas de la galería: parada (4:5) y acostada (3:2), encuadradas alrededor de la cara.
  for (const forma of ['vertical', 'horizontal']) {
    const tapa = fichas?.[id]?.tapas?.[forma];
    if (tapa) vistas.push({ id: `tapa-${forma}`, nombre: `Tapa ${forma}`, alt: fichas[id].alt ?? foto.alt, ...enPixeles(tapa, foto) });
  }
  for (const p of proyectos) {
    for (const d of p.detalles.filter((x) => x.foto === id)) {
      vistas.push({ id: `detalle-${d.rasgo}`, nombre: d.epigrafe, alt: d.alt ?? `Detalle: ${d.epigrafe[0].toLowerCase()}${d.epigrafe.slice(1)}`, ...enPixeles(d.recorte, foto) });
    }
  }
  for (const t of matriz?.trabajos ?? []) {
    if (t.foto !== id) continue;
    for (const [forma, rasgos] of [['', t.apaisado], ['-cuadrado', t.cuadrado]]) {
      for (const [rasgo, recorte] of Object.entries(rasgos ?? {})) vistas.push({ id: `rasgo-${rasgo}${forma}`, nombre: rasgo, alt: '', ...enPixeles(recorte, foto) });
    }
  }
  return vistas;
}

/** Procesa de a pocas para no llenar la memoria. */
async function enTandas(tareas, limite) {
  const cola = [...tareas];
  await Promise.all(Array.from({ length: limite }, async () => { while (cola.length) await cola.shift()(); }));
}

/** Dirección con sentido para Google Imágenes: el trabajo, la firma y el encuadre. Solo firma lo que se le acredita. */
const nombreDe = (id) => {
  const p = proyectos.find((x) => x.fotos.some((f) => f.id.toLowerCase() === id));
  if (!p) return `jenny-rojas-makeup-${id}`;
  const n = p.fotos.findIndex((f) => f.id.toLowerCase() === id) + 1;
  return `${p.slug}-${p.oficios.includes('makeup') ? 'maquillaje-jenny-rojas-' : ''}${n}`;
};
const huella = (...partes) => createHash('sha256').update(partes.map((x) => (Buffer.isBuffer(x) ? x : JSON.stringify(x))).join('|')).digest('hex').slice(0, 8);

const indice = {};
const usados = new Set(['indice.json']);
const tareas = [];
let hechos = 0;
const guardar = (nombre, producir) => {
  usados.add(nombre);
  if (existentes.has(nombre)) return;
  tareas.push(async () => { await writeFile(join(salida, nombre), await producir()); hechos += 1; });
};

for (const foto of fotos) {
  const original = await readFile(join(RAIZ, 'contenido/fotos/originales', foto.archivo));
  const deOrigen = huella(original);
  const base = nombreDe(foto.id);
  // La foto derecha se decodifica una sola vez, y solo si falta algún archivo.
  let derecha;
  const pixeles = () => (derecha ??= sharp(original).rotate(foto.rotar ?? 0).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }).then((r) => {
    if (r.info.width !== foto.ancho || r.info.height !== foto.alto) throw new Error(`${foto.id}: el catálogo dice ${foto.ancho}×${foto.alto} y la foto derecha mide ${r.info.width}×${r.info.height}`);
    return r;
  }));
  const cortar = async (caja) => { const { data, info } = await pixeles(); return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).extract(caja); };
  const [W, H] = [foto.ancho, foto.alto];
  const entrada = (indice[foto.id] = { foco: foto.foco, compartir: null, vistas: {} });

  for (const v of vistasDe(foto)) {
    const left = Math.max(0, Math.round(v.x));
    const top = Math.max(0, Math.round(v.y));
    const caja = { left, top, width: Math.min(W - left, Math.round(v.ancho)), height: Math.min(H - top, Math.round(v.alto)) };
    if (caja.width < 40 || caja.height < 40) throw new Error(`${foto.id}/${v.id}: el recorte queda fuera de la foto`);
    // Más ancho que el detalle real de la foto es peso sin información.
    const tope = Math.round(Math.min(caja.width, (foto.anchoMaximo ?? W) * (caja.width / W), anchos.at(-1) * 1.12));
    const lista = [...new Set([...anchos.filter((a) => a < tope * 0.9), tope])];
    const { dominant } = await sharp(await (await cortar(caja)).resize(48).png().toBuffer()).stats();
    const color = `#${[dominant.r, dominant.g, dominant.b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
    entrada.vistas[v.id] = {
      nombre: v.nombre, alt: v.alt, ancho: caja.width, alto: caja.height, color,
      // Qué parte de la foto es, en fracciones: sirve para ubicar un punto (un ojo, una ceja) en este encuadre.
      recorte: [caja.left / W, caja.top / H, caja.width / W, caja.height / H].map((n) => Math.round(n * 1e4) / 1e4),
      tamanos: lista.map((ancho) => {
        const alto = Math.round((caja.height * ancho) / caja.width);
        const archivos = Object.fromEntries(formatos.map((f) => [f, `${base}-${v.id}-${ancho}.${huella(deOrigen, foto.rotar ?? 0, caja, ancho, alto, f, AJUSTES[f])}.${f}`]));
        for (const f of formatos) guardar(archivos[f], async () => CODIFICAR[f]((await cortar(caja)).resize(ancho, alto, { kernel: 'lanczos3', fit: 'fill' })).toBuffer());
        return { ancho, alto, archivos };
      }),
    };
  }

  // Imagen para compartir: 1200 × 630 alrededor de la cara, sin agrandar la foto.
  const tapa = fichas?.[foto.id.toUpperCase()]?.tapas?.compartir;
  const pedida = tapa ? enPixeles(tapa, foto) : { x: 0, y: 0, ancho: W, alto: 0 };
  const razon = 1200 / 630;
  const w = Math.min(W, Math.round(pedida.ancho));
  const h = Math.min(H, Math.round(w / razon));
  const caja = { left: Math.min(W - w, Math.max(0, Math.round(pedida.x))), top: Math.min(H - h, Math.max(0, Math.round(pedida.y))), width: w, height: h };
  const ancho = Math.min(1200, w);
  // El ancho va en el nombre: así se declara el tamaño verdadero al compartir (src/lib/seo.ts).
  entrada.compartir = `${base}-compartir-${ancho}.${huella(deOrigen, caja, ancho, AJUSTES.jpg)}.jpg`;
  guardar(entrada.compartir, async () => CODIFICAR.jpg((await cortar(caja)).resize(ancho, Math.round(ancho / razon), { fit: 'fill' })).toBuffer());
}

await enTandas(tareas, Math.max(2, Math.min(6, availableParallelism())));
await writeFile(archivoIndice, `${JSON.stringify({ fotos: indice })}\n`);
// Se retiran las variantes de una corrida anterior que ya no corresponden a nada.
const sobran = [...existentes].filter((n) => !usados.has(n));
await Promise.all(sobran.map((n) => rm(join(salida, n))));
const archivos = [...usados].filter((n) => n !== 'indice.json');
if (cache) await espejar(salida, cache, archivos);
let publicadas = '';
if (publicar) {
  // En producción, una foto sin permiso no llega a tener dirección. Cuando el contenido vive en la base, ninguna.
  const produccion = process.env.APP_ENV === 'produccion';
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  // Un «no» vale en todos lados. El plazo provisorio, solo para lo que ya se veía en el sitio anterior y nunca en el sitio
  // publicado sin panel: nadie lo haría cumplir.
  const dijoQueNo = ({ permiso: p }) => p?.persona === 'rechazada' || p?.autor === 'rechazada';
  const permitida = ({ permiso: p, autorizacion }) => !!p
    && ((!!p.decision && autorizacion === 'publicada-antes') || (['autorizada', 'no_aparece'].includes(p.persona) && ['autorizada', 'propia'].includes(p.autor)) || (!produccion && autorizacion === 'publicada-antes' && (p.hasta ?? '') >= hoy));
  // Una copia de prueba en internet la abre cualquiera que tenga la dirección: ahí no se estrena ninguna foto.
  const enInternet = process.env.APP_ENV === 'prueba';
  const van = process.env.CONTENIDO === 'base' ? [] : fotos.filter((f) => !dijoQueNo(f)).filter((f) => permitida(f) || (!produccion && (!enInternet || f.autorizacion === 'publicada-antes')));
  const nombres = van.flatMap((f) => [indice[f.id].compartir, ...Object.values(indice[f.id].vistas).flatMap((v) => v.tamanos.flatMap((t) => Object.values(t.archivos)))]);
  await espejar(salida, publicar, [...new Set(nombres)]);
  publicadas = ` Publicadas: ${van.length}.`;
}
console.log(`[fotos] ${fotos.length} fotos, ${archivos.length} archivos: ${hechos} nuevos, ${sobran.length} retirados.${publicadas}`);
