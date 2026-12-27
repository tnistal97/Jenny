// node --test scripts/instagram/importar.test.mjs
// Las pruebas de imágenes necesitan `sharp`: correlas desde el sitio o el showroom, o se saltean.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  aCsv, armarInventario, cargarSharp, celda, compararConLaWeb, corregirTexto, creditosDelTexto, enlaceConocido, etiquetas,
  fechaDelCodigo, indexarWeb, leerEntradaNueva, menciones, proponerCategoria,
} from './importar.mjs';

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const MUESTRA = join(AQUI, 'muestra');
const ORIGINALES = join(AQUI, '../../contenido/fotos/originales');
const sharp = cargarSharp();
const sinSharp = sharp ? false : 'falta sharp';
let temporal;

before(async () => { temporal = await mkdtemp(join(tmpdir(), 'instagram-')); });
after(() => rm(temporal, { recursive: true, force: true }));

const pares = (texto) => creditosDelTexto(texto).map((c) => `${c.rol} ${c.cuenta ?? c.nombre}`);

describe('texto', () => {
  test('repara la codificación de la descarga y respeta lo que ya está bien', () => {
    const roto = (t) => Buffer.from(t, 'utf8').toString('latin1');
    assert.equal(corregirTexto(roto('Más glow, mañana 💄✨')), 'Más glow, mañana 💄✨');
    assert.equal(corregirTexto('Más glow, mañana 💄'), 'Más glow, mañana 💄');
    assert.equal(corregirTexto('ñ suelta'), 'ñ suelta');
    assert.equal(corregirTexto(undefined), '');
  });

  test('junta menciones y etiquetas sin confundir un correo', () => {
    const texto = 'Con @Peinado.X y @foto_y. Escribí a hola@correo.com #Piel #pielLuminosa #año2026 #piel';
    assert.deepEqual(menciones(texto), ['@peinado.x', '@foto_y']);
    assert.deepEqual(etiquetas(texto), ['piel', 'pielluminosa', 'año2026']);
  });
});

describe('créditos', () => {
  test('lee las formas habituales de acreditar', () => {
    assert.deepEqual(pares('Makeup: @a.b\nHair @c\nPh: @d'), ['maquillaje @a.b', 'peinado @c', 'fotografía @d']);
    assert.deepEqual(pares('MUA @a | Pelo @b | 📸 @c'), ['maquillaje @a', 'peinado @b', 'fotografía @c']);
    assert.deepEqual(pares('Makeup & Hair by @a'), ['maquillaje @a', 'peinado @a']);
    assert.deepEqual(pares('Make @a / Styling: @b y @c'), ['maquillaje @a', 'estilismo @b', 'estilismo @c']);
    assert.deepEqual(pares('💇🏻‍♀️ @a 💅 @b'), ['peinado @a', 'uñas @b']);
    assert.deepEqual(pares('@a (hair) @b (fotógrafa)'), ['peinado @a', 'fotografía @b']);
    assert.deepEqual(pares('Fotografía: Nombre Apellido'), ['fotografía Nombre Apellido']);
  });

  test('marca como dudoso lo que no se puede repartir', () => {
    const creditos = creditosDelTexto('Maquillaje y pelo: @a @b');
    assert.equal(creditos.length, 4);
    assert.ok(creditos.every((c) => c.dudoso && !c.verificado));
    assert.ok(!creditosDelTexto('Maquillaje y pelo → @a').some((c) => c.dudoso));
  });

  test('no inventa créditos donde no los hay', () => {
    assert.deepEqual(pares('Gracias @jennyrojas.makeup @otra por el día'), []);
    assert.deepEqual(pares('Estudio: abierto de lunes a viernes'), []);
    assert.deepEqual(pares('Me encanta este look para la noche'), []);
  });

  test('propone categoría y dice por qué', () => {
    assert.equal(proponerCategoria('Backstage de una campaña').propuesta, 'editorial');
    assert.equal(proponerCategoria('Para una fiesta de noche').propuesta, 'social');
    assert.equal(proponerCategoria('Con @fiesta.de.muestra').propuesta, 'beauty');
    assert.equal(proponerCategoria('', creditosDelTexto('Ph: @a\nStyling: @b')).propuesta, 'editorial');
    assert.match(proponerCategoria('Cejas peinadas').motivo, /cejas/);
  });
});

describe('fechas y enlaces', () => {
  test('saca la fecha del código corto', () => {
    assert.equal(fechaDelCodigo('DY3Ob8GDvbW').toISOString().slice(0, 19), '2026-05-28T00:52:32');
    assert.equal(fechaDelCodigo('DXSTujlltiP').toISOString().slice(0, 19), '2026-04-18T20:15:28');
  });

  test('asigna un enlace conocido solo si coincide la hora', () => {
    const enlaces = [{ url: 'a', fecha: new Date('2026-04-19T00:50:00Z') }];
    assert.equal(enlaceConocido(new Date('2026-04-19T00:55:05Z'), enlaces).url, 'a');
    assert.equal(enlaceConocido(new Date('2026-04-19T03:00:00Z'), enlaces), null);
  });
});

describe('inventario de la muestra', () => {
  const opciones = { cuenta: 'cuenta.de.muestra', catalogo: join(AQUI, 'no-existe.json') };

  test('ordena, corrige, clasifica y deja todo pendiente', async () => {
    const { publicaciones, avisos } = await armarInventario(MUESTRA, opciones);
    assert.deepEqual(publicaciones.map((p) => [p.dia, p.tipo, p.medios.length]), [
      ['2026-05-19', 'reel', 1], ['2026-04-18', 'carrusel', 2], ['2026-03-14', 'foto', 1],
    ]);
    const [reel, carrusel, foto] = publicaciones;
    assert.match(carrusel.texto, /^Publicación inventada .* otoño ✨/);
    assert.deepEqual(carrusel.serviciosDeJenny, ['maquillaje']);
    assert.ok(carrusel.notas.some((n) => n.includes('el peinado es de otra persona')));
    assert.match(foto.texto, /mañana, corazón/);
    assert.equal(reel.categoria.propuesta, 'proceso');
    assert.ok(publicaciones.every((p) => p.autorizacion === 'pendiente' && p.publicar === false));
    assert.ok(avisos.some((a) => a.includes('1 publicación archivada')));
  });

  test('descarta la ubicación y los datos del teléfono', async () => {
    const texto = JSON.stringify(await armarInventario(MUESTRA, opciones));
    assert.doesNotMatch(texto, /latitude|12\.345678|telefono-inventado/);
  });

  test('suma las archivadas solo si se piden', async () => {
    const { publicaciones } = await armarInventario(MUESTRA, { ...opciones, archivadas: true });
    assert.equal(publicaciones.length, 4);
    assert.ok(publicaciones.at(-1).notas.some((n) => n.includes('la archivó')));
  });

  test('escribe el CSV y el JSON desde la terminal', async () => {
    const salida = join(temporal, 'salida');
    const { stdout } = await promisify(execFile)(process.execPath, [join(AQUI, 'importar.mjs'), MUESTRA, '--salida', salida, '--desde', '2026-04-01', '--sin-fotos']);
    assert.match(stdout, /^2 publicaciones/);
    assert.deepEqual((await readdir(salida)).sort(), ['inventario.csv', 'inventario.json']);
    const csv = await readFile(join(salida, 'inventario.csv'), 'utf8');
    const modelo = await readFile(join(AQUI, '../../docs/contenido/inventario-instagram.csv'), 'utf8');
    assert.equal(csv.replace('\uFEFF', '').split('\r\n')[0], modelo.split(/\r?\n/)[0]);
  });

  test('avisa si la descarga vino en HTML', async () => {
    const carpeta = join(temporal, 'html');
    await mkdir(carpeta);
    await writeFile(join(carpeta, 'posts_1.html'), '');
    await assert.rejects(armarInventario(carpeta, opciones), /JSON/);
  });

  test('entiende el formato nuevo cuando no viene el clásico', () => {
    const entrada = leerEntradaNueva({
      timestamp: 1776560105,
      label_values: [
        { label: 'Caption', value: 'PequeÃ±a prueba' },
        { dict: [{ label: 'Media', media: [{ uri: 'media/posts/a.jpg' }, { uri: 'media/posts/b.jpg' }] }], title: 'Media' },
      ],
    });
    assert.deepEqual([entrada.texto, entrada.tipo, entrada.medios.length], ['Pequeña prueba', 'carrusel', 2]);
  });
});

describe('planilla', () => {
  test('protege comillas, saltos y celdas que parecen fórmulas', () => {
    assert.equal(celda('a, "b"\nc'), '"a, ""b""\nc"');
    assert.equal(celda('=SUMA(A1)'), "'=SUMA(A1)");
    assert.equal(celda('@cuenta'), "'@cuenta");
    assert.equal(celda(null), '');
    assert.equal(aCsv({ publicaciones: [] }).split('\r\n').length, 2);
  });
});

describe('comparación con las fotos de la web', { skip: sinSharp }, () => {
  test('reconoce una foto de la muestra girada, achicada y recomprimida', async () => {
    const web = join(temporal, 'web');
    await mkdir(web);
    await sharp(join(MUESTRA, 'media/posts/202604/17900000000000002.jpg')).rotate(90).resize(260).jpeg({ quality: 45 }).toFile(join(web, 'f90-prueba.jpg'));
    const { publicaciones } = await armarInventario(MUESTRA, { cuenta: 'cuenta.de.muestra', originales: web, catalogo: 'no', sharp });
    assert.deepEqual(publicaciones.map((p) => p.enLaWeb.estado), ['sin comparar', 'en parte', 'no']);
    assert.deepEqual([publicaciones[1].enLaWeb.fotos, publicaciones[1].enLaWeb.nuevas], [['f90'], 1]);
    assert.match(aCsv({ publicaciones }), /reemplazar f90: esta copia es más grande/);
  });

  test('cada foto de la web se reconoce a sí misma y no se confunde con otra', async (t) => {
    const nombres = await readdir(ORIGINALES).catch(() => []);
    if (!nombres.length) return t.skip('no están los originales');
    const web = await indexarWeb(sharp, ORIGINALES);
    for (const foto of web) {
      const copia = join(temporal, 'copia.jpg');
      await sharp(join(ORIGINALES, foto.nombre)).resize(700, 875, { fit: 'cover' }).jpeg({ quality: 60 }).toFile(copia);
      const misma = await compararConLaWeb(sharp, copia, web);
      assert.deepEqual([misma.estado, misma.foto], ['sí', foto.id]);
      const otras = await compararConLaWeb(sharp, copia, web.filter((f) => f.id !== foto.id));
      assert.equal(otras.estado, 'no', `${foto.id} se confunde con ${otras.foto}`);
    }
    return undefined;
  });
});
