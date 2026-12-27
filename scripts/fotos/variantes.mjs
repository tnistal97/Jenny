// Genera los tamaños de cada foto y de cada encuadre que usa el sitio.
//
//   node scripts/fotos/variantes.mjs --salida public/fotos --formatos avif,webp [--anchos 480,800,1200,1800]
//
// Encuadres: la foto entera, los recortes de contenido/fotos/catalogo.json y los acercamientos que pide cada
// trabajo en contenido/proyectos.json. Los originales no se tocan, nunca se agranda una foto y no se aplica
// ningún filtro: solo se corta, se achica y se comprime.
//
// Deja un índice (indice.json) con medidas, archivos, texto alternativo y un color de espera por imagen. Si no
// cambió nada desde la última corrida, no hace nada.

import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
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
const formatos = opcion('formatos', 'avif,webp').split(',');
const anchos = opcion('anchos', '480,800,1200,1800').split(',').map(Number);

const CODIFICAR = {
  // 4:4:4: el submuestreo de color ensucia el borde de los labios y las sombras saturadas.
  avif: (s) => s.avif({ quality: 60, effort: 4, chromaSubsampling: '4:4:4' }),
  webp: (s) => s.webp({ quality: 84, effort: 5, smartSubsample: true }),
  jpg: (s) => s.jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: '4:4:4' }),
};

const leer = (ruta) => readFile(join(RAIZ, ruta), 'utf8');
const [textoCatalogo, textoProyectos, esteArchivo] = await Promise.all([leer('contenido/fotos/catalogo.json'), leer('contenido/proyectos.json'), readFile(fileURLToPath(import.meta.url), 'utf8')]);
const catalogo = JSON.parse(textoCatalogo);
const { proyectos, matriz, fotos: fichas } = JSON.parse(textoProyectos);
const fotos = (Array.isArray(catalogo) ? catalogo : catalogo.fotos).filter((f) => f.autorizacion !== 'no-usar');

const clave = createHash('sha256').update([textoCatalogo, textoProyectos, esteArchivo, formatos.join(), anchos.join(), sharp.versions.vips].join('\0')).digest('hex').slice(0, 16);
await mkdir(salida, { recursive: true });
const anterior = await readFile(join(salida, 'indice.json'), 'utf8').then(JSON.parse).catch(() => null);
if (anterior?.clave === clave) {
  const presentes = new Set(await readdir(salida));
  const completos = Object.values(anterior.fotos).every((f) => Object.values(f.vistas).every((v) => v.tamanos.every((t) => Object.values(t.archivos).every((a) => presentes.has(a)))));
  if (completos) {
    console.log('[fotos] Sin cambios.');
    process.exit(0);
  }
}

/** De fracciones de 0 a 1 a píxeles de la foto derecha. */
const enPixeles = ([x, y, ancho, alto], foto) => ({ x: x * foto.ancho, y: y * foto.alto, ancho: ancho * foto.ancho, alto: alto * foto.alto });

/** Encuadres de una foto: los del catálogo, los detalles de sus trabajos y los de la comparación por rasgo. */
function vistasDe(foto) {
  const vistas = [{ id: 'completa', nombre: 'Foto entera', x: 0, y: 0, ancho: foto.ancho, alto: foto.alto, alt: foto.alt }];
  for (const r of foto.recortes ?? []) vistas.push(r);
  const id = foto.id.toUpperCase();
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

const indice = {};
const usados = new Set(['indice.json']);
const tareas = [];
const huella = (datos) => createHash('sha256').update(datos).digest('hex').slice(0, 8);

for (const foto of fotos) {
  const original = await readFile(join(RAIZ, 'contenido/fotos/originales', foto.archivo));
  const derecha = await sharp(original).rotate(foto.rotar ?? 0).toColourspace('srgb').png({ compressionLevel: 1 }).toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = derecha.info;
  if (W !== foto.ancho || H !== foto.alto) throw new Error(`${foto.id}: el catálogo dice ${foto.ancho}×${foto.alto} y la foto derecha mide ${W}×${H}`);
  const entrada = (indice[foto.id] = { foco: foto.foco, vistas: {}, compartir: null });

  for (const v of vistasDe(foto)) {
    const left = Math.max(0, Math.round(v.x));
    const top = Math.max(0, Math.round(v.y));
    const caja = { left, top, width: Math.min(W - left, Math.round(v.ancho)), height: Math.min(H - top, Math.round(v.alto)) };
    if (caja.width < 40 || caja.height < 40) throw new Error(`${foto.id}/${v.id}: el recorte queda fuera de la foto`);
    const pixeles = await sharp(derecha.data).extract(caja).png({ compressionLevel: 1 }).toBuffer();
    // Más ancho que el detalle real de la foto es peso sin información.
    const tope = Math.min(caja.width, Math.round((foto.anchoMaximo ?? W) * (caja.width / W) * 1.0001) || caja.width, anchos.at(-1) * 1.12);
    const lista = [...new Set([...anchos.filter((a) => a < tope * 0.9), Math.round(tope)])];
    const { dominant } = await sharp(await sharp(pixeles).resize(48).png().toBuffer()).stats();
    const color = `#${[dominant.r, dominant.g, dominant.b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
    const vista = (entrada.vistas[v.id] = { nombre: v.nombre, alt: v.alt, ancho: caja.width, alto: caja.height, color, tamanos: [] });
    for (const ancho of lista) {
      const alto = Math.round((caja.height * ancho) / caja.width);
      const archivos = {};
      vista.tamanos.push({ ancho, alto, archivos });
      for (const formato of formatos) {
        tareas.push(async () => {
          const datos = await CODIFICAR[formato](sharp(pixeles).resize(ancho, alto, { kernel: 'lanczos3', fit: 'fill' })).toBuffer();
          const nombre = `${foto.id}-${v.id}-${ancho}.${huella(datos)}.${formato}`;
          archivos[formato] = nombre;
          usados.add(nombre);
          await writeFile(join(salida, nombre), datos);
        });
      }
    }
  }

  // Imagen para compartir: 1200 × 630 alrededor del punto de interés, sin agrandar la foto.
  tareas.push(async () => {
    const tapa = fichas?.[foto.id.toUpperCase()]?.tapas?.compartir;
    const preparada = tapa ? enPixeles(tapa, foto) : foto.recortes?.find((r) => r.id === 'compartir');
    const razon = 1200 / 630;
    const w = preparada ? Math.round(preparada.ancho) : Math.min(W, Math.round(H * razon));
    const h = Math.round(w / razon);
    const left = preparada ? Math.round(preparada.x) : Math.round(Math.min(W - w, Math.max(0, (foto.foco.x / 100) * W - w / 2)));
    const top = preparada ? Math.round(preparada.y) : Math.round(Math.min(H - h, Math.max(0, (foto.foco.y / 100) * H - h * 0.45)));
    const datos = await sharp(derecha.data).extract({ left, top, width: Math.min(w, W - left), height: Math.min(h, H - top) }).resize(Math.min(1200, w), Math.round(Math.min(1200, w) / razon), { fit: 'fill' }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
    const nombre = `${foto.id}-compartir.${huella(datos)}.jpg`;
    entrada.compartir = nombre;
    usados.add(nombre);
    await writeFile(join(salida, nombre), datos);
  });
}

await enTandas(tareas, Math.max(2, Math.min(6, availableParallelism())));
await writeFile(join(salida, 'indice.json'), JSON.stringify({ clave, fotos: indice }));
// Se retiran las variantes de una corrida anterior que ya no corresponden a nada.
for (const viejo of await readdir(salida)) if (!usados.has(viejo)) await rm(join(salida, viejo));

const vistas = Object.values(indice).reduce((n, f) => n + Object.keys(f.vistas).length, 0);
console.log(`[fotos] ${fotos.length} fotos, ${vistas} encuadres y ${usados.size - 1} archivos en ${salida}`);
