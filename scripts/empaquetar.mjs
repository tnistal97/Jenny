// Arma el paquete que se publica en el servidor: un .tar.gz con todo lo que la aplicación necesita para
// correr con `node server.js` y nada más. Sirve igual desde Windows y desde Linux.
//
//   node scripts/empaquetar.mjs                compila y empaqueta
//   node scripts/empaquetar.mjs --sin-compilar usa la última compilación para el servidor, si es de este mismo commit y
//                                              estos mismos archivos; si no, se niega
//   node scripts/empaquetar.mjs --salida <dir> deja el paquete en otra carpeta (por defecto .next-servidor/paquete)
//
// CONTENIDO=base cuando el contenido ya se maneja desde el panel: el paquete no lleva ninguna foto. Lo decide
// ops/desplegar.sh, que se lo pregunta al sitio publicado.
//
// Se compila con una base conectada, que es como corre, pero es una base vacía que se crea acá y se borra al terminar:
// ningún dato ni clave del servidor pasa por esta máquina.
//
// El servidor es Linux x64 con glibc: los binarios de `sharp` de esta máquina se reemplazan por los de
// esa plataforma, con la versión exacta y la integridad que figuran en package-lock.json.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync, cpSync, createWriteStream, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync,
  readdirSync, readlinkSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { gunzipSync, createGzip } from 'node:zlib';
import { conBaseTemporal } from './base-temporal.mjs';

const DIRECCION = 'https://jennymakeup.com';
/** Su propia compilación: no pisa la de esta computadora. nginx-sitio.conf nombra esta misma carpeta. */
const COMPILACION = '.next-servidor';
const CONTENIDO = process.env.CONTENIDO === 'base' ? 'base' : '';

const raiz = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opcion = (nombre) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : undefined;
};
const sinCompilar = args.includes('--sin-compilar');
const salida = resolve(opcion('--salida') ?? join(raiz, COMPILACION, 'paquete'));
const etapa = join(salida, 'etapa');
const temporal = join(raiz, '.data', 'paquete');
const fotosPublicas = join(temporal, 'fotos');
const posix = (ruta) => ruta.split(sep).join('/');
const paso = (texto) => console.log(`· ${texto}`);
const fallar = (texto) => {
  console.error(`\nNo se armó el paquete: ${texto}`);
  process.exit(1);
};

// ---------------------------------------------------------------------------------------------------
// 1. Qué versión es
// ---------------------------------------------------------------------------------------------------
const git = (...a) => {
  const r = spawnSync('git', a, { cwd: raiz, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : '';
};
const pkg = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
const commitCompleto = process.env.GITHUB_SHA || git('rev-parse', 'HEAD') || 'sin-git';
const commit = commitCompleto.slice(0, 10);
// Cambios sin confirmar: el paquete no correspondería a ningún commit.
const sucio = git('status', '--porcelain', '--', '.') !== '';
const nombre = `jennymakeup-${pkg.version}-${commit}${sucio ? '-sucio' : ''}`;

// De qué fuentes salió una compilación: el commit más todo lo que haya sin confirmar (lo cambiado y lo nuevo, con su
// contenido). Queda anotado al compilar; con --sin-compilar tiene que ser lo mismo que hay ahora.
const marca = join(raiz, COMPILACION, 'compilado.json');
function huellaDeLasFuentes() {
  const salidaDe = (...a) => {
    const r = spawnSync('git', a, { cwd: raiz, maxBuffer: 1024 ** 3 });
    return r.status === 0 ? r.stdout : null;
  };
  const cambios = salidaDe('diff', 'HEAD', '--binary', '--', '.');
  const nuevos = salidaDe('ls-files', '--others', '--exclude-standard', '-z', '--', '.');
  if (cambios === null || nuevos === null) return null;
  const h = createHash('sha256').update(commitCompleto).update('\0').update(cambios).update('\0');
  for (const archivo of nuevos.toString('utf8').split('\0').filter(Boolean).sort()) {
    h.update(archivo).update('\0').update(readFileSync(join(raiz, archivo))).update('\0');
  }
  return h.digest('hex');
}

// ---------------------------------------------------------------------------------------------------
// 2. Las fotos que puede ver el público, y si se puede publicar
// ---------------------------------------------------------------------------------------------------
// Todo explícito, también lo vacío: Next lee por su cuenta los archivos .env de esta carpeta, y lo que ya tiene valor no lo cambia.
const { NODE_ENV: _, ...heredado } = process.env;
const entorno = {
  ...heredado, APP_ENV: 'produccion', SITE_URL: DIRECCION, CONTENIDO, SALIDA: 'standalone', DIST_DIR: COMPILACION,
  DATABASE_URL: '', DATABASE_POOL_MAX: '3', APP_SECRET: '', UPLOADS_DIR: '', ESTADO_DIR: '', VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '', BASE_EN_VISTA_PREVIA: '',
  NEXT_TELEMETRY_DISABLED: '1',
};
const correr = (argumentos, extra = {}) => spawnSync(process.execPath, argumentos, { cwd: raiz, stdio: 'inherit', env: { ...entorno, ...extra } }).status === 0;

paso(CONTENIDO === 'base' ? 'El contenido se maneja desde el panel: no viaja ninguna foto.' : 'Separando las fotos que tienen los dos permisos…');
if (!correr(['scripts/fotos/variantes.mjs', '--salida', '.fotos', '--indice', 'src/content/fotos.generado.json', '--cache', '.next/cache/fotos', '--formatos', 'avif,webp', '--publicar', posix(relative(raiz, fotosPublicas))])) fallar('no se pudieron preparar las fotos.');
if (!correr(['--import', 'tsx', 'scripts/listo-para-publicar.ts', posix(relative(raiz, fotosPublicas))])) fallar('falta algo imprescindible para publicar (está arriba).');

// ---------------------------------------------------------------------------------------------------
// 3. Compilar
// ---------------------------------------------------------------------------------------------------
// Las claves de esta máquina que hubiera en el entorno: abajo se comprueba que ninguna haya viajado. Tampoco la de la base vacía.
const secretos = Object.entries(process.env).filter(([clave, valor]) => /SECRET|KEY|TOKEN|PASSWORD|DATABASE_URL/.test(clave) && valor.length >= 12).map(([clave, valor]) => ({ clave, valor: Buffer.from(valor) }));

if (!sinCompilar) {
  paso('Compilando (next build)…');
  const bien = await conBaseTemporal(join(temporal, 'base'), (DATABASE_URL, clave) => {
    secretos.push({ clave: 'la base de la compilación', valor: Buffer.from(clave) });
    return correr(['--import', 'tsx', 'scripts/migrate.ts'], { DATABASE_URL }) && correr([join(raiz, 'node_modules', 'next', 'dist', 'bin', 'next'), 'build'], { DATABASE_URL });
  });
  if (!bien) fallar('la compilación falló.');
  writeFileSync(marca, `${JSON.stringify({ commit: commitCompleto, fuentes: huellaDeLasFuentes(), contenido: CONTENIDO }, null, 2)}\n`);
} else {
  const compilado = existsSync(marca) ? JSON.parse(readFileSync(marca, 'utf8')) : null;
  const ahora = huellaDeLasFuentes();
  if (!compilado) fallar(`no hay ninguna compilación para el servidor en ${COMPILACION}. Repetí sin --sin-compilar.`);
  if (ahora === null) fallar('sin git no se puede comprobar que la compilación sea la de estos archivos. Repetí sin --sin-compilar.');
  if (compilado.commit !== commitCompleto || compilado.fuentes !== ahora || compilado.contenido !== CONTENIDO) {
    fallar(`la compilación que hay en ${COMPILACION} no corresponde a lo que hay ahora (se compiló con el commit ${String(compilado.commit).slice(0, 10)} y ahora es el ${commit}, cambió algún archivo desde entonces, o el contenido pasó al panel). Repetí sin --sin-compilar.`);
  }
}
const standalone = join(raiz, COMPILACION, 'standalone');
if (!existsSync(join(standalone, 'server.js'))) fallar(`no existe ${COMPILACION}/standalone/server.js (¿falta compilar?).`);

// ---------------------------------------------------------------------------------------------------
// 4. Copiar lo que viaja
// ---------------------------------------------------------------------------------------------------
rmSync(etapa, { recursive: true, force: true });
mkdirSync(etapa, { recursive: true });

/** Enlaces simbólicos del paquete: ruta dentro del paquete → destino relativo. */
const enlaces = new Map();

// Next deja enlaces con ruta absoluta de esta máquina (.next/node_modules/pg-<huella> → node_modules/pg).
// En el paquete viajan como enlaces relativos; en la carpeta de etapa no se crean (Windows pide permisos).
function copiar(origen, destino, base = origen) {
  for (const entrada of readdirSync(origen, { withFileTypes: true })) {
    const desde = join(origen, entrada.name);
    const hacia = join(destino, entrada.name);
    const info = lstatSync(desde);
    if (info.isSymbolicLink()) {
      const real = resolve(origen, readlinkSync(desde));
      if (relative(base, real).startsWith('..')) fallar(`el enlace ${desde} apunta fuera de la compilación.`);
      enlaces.set(posix(relative(etapa, hacia)), posix(relative(origen, real)));
    } else if (info.isDirectory()) {
      mkdirSync(hacia, { recursive: true });
      copiar(desde, hacia, base);
    } else if (info.isFile()) {
      // Ningún archivo de entorno viaja: los valores reales viven en /etc/jennymakeup/app.env.
      if (/^\.env/.test(entrada.name)) continue;
      cpSync(desde, hacia);
    }
  }
}

paso('Copiando la aplicación…');
copiar(standalone, etapa);
// Lo público, con las fotos separadas arriba en lugar de las de esta computadora.
rmSync(join(etapa, 'public'), { recursive: true, force: true });
for (const [origen, destino] of [[join(raiz, 'public'), 'public'], [fotosPublicas, 'public/fotos'], [join(raiz, COMPILACION, 'static'), `${COMPILACION}/static`], [join(raiz, 'drizzle'), 'drizzle']]) {
  if (destino === 'public/fotos') rmSync(join(etapa, destino), { recursive: true, force: true });
  mkdirSync(join(etapa, destino), { recursive: true });
  copiar(origen, join(etapa, destino));
}

// Las páginas que Next dejó armadas al compilar salen de una base vacía: no viajan. En el servidor, cada una se arma con lo que
// haya en su base la primera vez que alguien la pide, y queda en memoria. Si viajaran, después de cada reinicio volvería a verse
// lo que había al compilar, aunque desde entonces Jenny lo haya cambiado o retirado.
let armadas = 0;
(function quitar(carpeta) {
  for (const entrada of readdirSync(carpeta, { withFileTypes: true })) {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory() && !entrada.name.endsWith('.segments')) quitar(ruta);
    else if (entrada.isDirectory() || /\.(html|rsc|meta|body)$/.test(entrada.name)) { rmSync(ruta, { recursive: true, force: true }); armadas += 1; }
  }
})(join(etapa, COMPILACION, 'server', 'app'));
paso(`Páginas ya armadas que no viajan: ${armadas}`);

// ---------------------------------------------------------------------------------------------------
// 5. Scripts del servidor, cada uno en un solo archivo
// ---------------------------------------------------------------------------------------------------
const { build } = await import('esbuild');
const scriptsIncluidos = [];
for (const fuente of ['scripts/migrate.ts', 'scripts/admin-invite.ts', 'scripts/procesar-foto.ts']) {
  const destino = `scripts/${fuente.split('/').pop().replace(/\.ts$/, '.mjs')}`;
  await build({
    entryPoints: [join(raiz, fuente)], outfile: join(etapa, destino), absWorkingDir: raiz,
    bundle: true, platform: 'node', format: 'esm', target: 'node22', legalComments: 'none', logLevel: 'warning',
    // `server-only` corta la importación fuera de Next; con esta condición se resuelve a un módulo vacío.
    conditions: ['react-server'],
    // sharp trae binarios: se usa el del paquete. pg-native es opcional y no se instala.
    external: ['sharp', 'pg-native'],
    // pg y otras dependencias son CommonJS y piden módulos de Node con require().
    banner: { js: "import { createRequire as __crearRequire } from 'node:module';\nconst require = __crearRequire(import.meta.url);" },
  });
  scriptsIncluidos.push(destino);
}
paso(`Scripts: ${scriptsIncluidos.join(', ')}`);

// ---------------------------------------------------------------------------------------------------
// 6. sharp para Linux x64 (glibc)
// ---------------------------------------------------------------------------------------------------
const lock = JSON.parse(readFileSync(join(raiz, 'package-lock.json'), 'utf8'));
const sharpLock = lock.packages['node_modules/sharp'];
const cache = join(raiz, 'node_modules', '.cache', 'empaquetar');
mkdirSync(cache, { recursive: true });

function integridadOk(datos, integridad) {
  const [algoritmo, esperado] = integridad.split('-');
  return createHash(algoritmo).update(datos).digest('base64') === esperado;
}

/** Lee un .tgz de npm y devuelve sus archivos (sin la carpeta `package/`). */
function leerTgz(datos) {
  const tar = gunzipSync(datos);
  const archivos = [];
  let largo = null;
  for (let pos = 0; pos + 512 <= tar.length;) {
    const cabecera = tar.subarray(pos, pos + 512);
    if (cabecera.every((b) => b === 0)) break;
    const texto = (desde, cuanto) => cabecera.subarray(desde, desde + cuanto).toString('utf8').replace(/\0.*$/s, '');
    const tamano = parseInt(texto(124, 12).trim() || '0', 8);
    const tipo = String.fromCharCode(cabecera[156] || 48);
    const cuerpo = tar.subarray(pos + 512, pos + 512 + tamano);
    pos += 512 + Math.ceil(tamano / 512) * 512;
    if (tipo === 'L') { largo = cuerpo.toString('utf8').replace(/\0.*$/s, ''); continue; }
    if (tipo === 'x') {
      const ruta = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(cuerpo.toString('utf8'));
      if (ruta) largo = ruta[1];
      continue;
    }
    const prefijo = texto(345, 155);
    const ruta = largo ?? (prefijo ? `${prefijo}/${texto(0, 100)}` : texto(0, 100));
    largo = null;
    if (tipo !== '0') continue;
    const partes = ruta.split('/').slice(1);
    if (!partes.length || partes.some((p) => p === '..' || p === '' || p.includes('\\'))) fallar(`ruta inesperada en un paquete de npm: ${ruta}`);
    archivos.push({ ruta: partes.join('/'), datos: cuerpo });
  }
  return archivos;
}

async function traer(paquete) {
  const dato = lock.packages[`node_modules/${paquete}`];
  if (!dato?.resolved || !dato.integrity) fallar(`${paquete} no figura en package-lock.json.`);
  const pedida = sharpLock.optionalDependencies?.[paquete];
  if (pedida !== dato.version) fallar(`${paquete}: sharp pide ${pedida} y el lockfile tiene ${dato.version}.`);
  if (!dato.resolved.startsWith('https://registry.npmjs.org/')) fallar(`${paquete} no viene del registro de npm.`);
  const archivo = join(cache, `${paquete.replace('/', '-')}-${dato.version}.tgz`);
  let datos = existsSync(archivo) ? readFileSync(archivo) : null;
  if (!datos || !integridadOk(datos, dato.integrity)) {
    const respuesta = await fetch(dato.resolved);
    if (!respuesta.ok) fallar(`no se pudo bajar ${dato.resolved} (${respuesta.status}).`);
    datos = Buffer.from(await respuesta.arrayBuffer());
    if (!integridadOk(datos, dato.integrity)) fallar(`${paquete}: lo descargado no coincide con la integridad del lockfile.`);
    writeFileSync(archivo, datos);
  }
  const destino = join(etapa, 'node_modules', ...paquete.split('/'));
  rmSync(destino, { recursive: true, force: true });
  for (const { ruta, datos: contenido } of leerTgz(datos)) {
    mkdirSync(dirname(join(destino, ruta)), { recursive: true });
    writeFileSync(join(destino, ruta), contenido);
  }
  return `${paquete}@${dato.version}`;
}

paso('Reemplazando los binarios de sharp por los de linux-x64…');
const img = join(etapa, 'node_modules', '@img');
if (JSON.parse(readFileSync(join(etapa, 'node_modules', 'sharp', 'package.json'), 'utf8')).version !== sharpLock.version) {
  fallar('la versión de sharp compilada no es la del lockfile.');
}
for (const carpeta of readdirSync(img)) {
  if (carpeta.startsWith('sharp-')) rmSync(join(img, carpeta), { recursive: true, force: true });
}
const binarios = [await traer('@img/sharp-linux-x64'), await traer('@img/sharp-libvips-linux-x64')];

// ---------------------------------------------------------------------------------------------------
// 7. Sin rastros de la máquina que compiló
// ---------------------------------------------------------------------------------------------------
// Next anota la carpeta de compilación en su configuración. En el servidor no se usa; se deja la de allá.
const enServidor = '/var/www/jennymakeup/current';
const comoJson = (ruta) => JSON.stringify(ruta).slice(1, -1);
for (const archivo of ['server.js', `${COMPILACION}/required-server-files.json`]) {
  let texto = readFileSync(join(etapa, archivo), 'utf8');
  for (const [local, remoto] of [[raiz, enServidor], [dirname(raiz), dirname(enServidor)]]) {
    texto = texto.split(comoJson(local)).join(remoto).split(posix(local)).join(remoto);
  }
  writeFileSync(join(etapa, archivo), texto);
}

const version = {
  nombre, version: pkg.version, commit: commitCompleto, conCambiosSinConfirmar: sucio, contenido: CONTENIDO === 'base' ? 'panel' : 'repositorio',
  fecha: new Date().toISOString(), node: process.version,
  next: lock.packages['node_modules/next'].version, sharp: sharpLock.version, binarios, scripts: scriptsIncluidos,
};
writeFileSync(join(etapa, 'VERSION.json'), `${JSON.stringify(version, null, 2)}\n`);

// ---------------------------------------------------------------------------------------------------
// 8. Revisar lo que quedó
// ---------------------------------------------------------------------------------------------------
paso('Revisando el contenido…');
const archivos = [];
(function recorrer(carpeta) {
  for (const entrada of readdirSync(carpeta, { withFileTypes: true })) {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) recorrer(ruta);
    else archivos.push(ruta);
  }
})(etapa);

// Un original que no se puede usar no viaja nunca; con el contenido en el panel, no viaja ninguno.
const catalogo = JSON.parse(readFileSync(join(raiz, 'contenido', 'fotos', 'catalogo.json'), 'utf8'));
const prohibidos = new Set(catalogo.filter((f) => f.autorizacion === 'no-usar' || CONTENIDO === 'base').map((f) => f.archivo));
const permitidas = new Set(readdirSync(fotosPublicas));
const rastros = [raiz, dirname(raiz)].flatMap((r) => [Buffer.from(comoJson(r)), Buffer.from(posix(r)), Buffer.from(r)]);

const problemas = [];
const esElf64 = (ruta) => {
  const b = Buffer.alloc(20);
  const fd = openSync(ruta, 'r');
  readSync(fd, b, 0, 20, 0);
  closeSync(fd);
  // 0x7F 'ELF', 64 bits, little endian, máquina 0x3E (x86-64).
  return b.readUInt32BE(0) === 0x7f454c46 && b[4] === 2 && b[5] === 1 && b.readUInt16LE(18) === 0x3e;
};
let elf = 0;
for (const ruta of archivos) {
  const rel = posix(relative(etapa, ruta));
  const base = rel.split('/').pop();
  const propio = !rel.startsWith('node_modules/');
  if (/^\.env/.test(base)) problemas.push(`archivo de entorno: ${rel}`);
  if (/(^|\/)(\.uploads|\.data|\.git|tests|test-results|showroom|docs|ops)\//.test(rel) && propio) problemas.push(`carpeta que no debe viajar: ${rel}`);
  if (prohibidos.has(base) || (CONTENIDO === 'base' && /^(\.fotos|contenido\/fotos\/originales)\//.test(rel))) problemas.push(`foto que no debe viajar: ${rel}`);
  if (rel.startsWith('public/fotos/') && !permitidas.has(base)) problemas.push(`foto sin permiso a la vista: ${rel}`);
  if (/\.(exe|dll|cmd|bat|ps1|pdb)$/i.test(base) || /win32|darwin|wasm32/.test(rel)) problemas.push(`binario de otra plataforma: ${rel}`);
  if (propio && /\.(ts|tsx)$/.test(base)) problemas.push(`fuente de más: ${rel}`);
  if (propio && /^(src|scripts\/.*\.ts|node_modules\/\.cache)/.test(rel)) problemas.push(`fuente de más: ${rel}`);
  if (/\.(node|so)(\.\d+)*$/.test(base)) {
    if (esElf64(ruta)) elf += 1;
    else problemas.push(`no es un binario ELF x86-64: ${rel}`);
  }
  if (statSync(ruta).size < 8 * 1024 * 1024 && !/\.(node|so|woff2|avif|webp|jpg|png|ico)(\.\d+)*$/.test(base)) {
    const contenido = readFileSync(ruta);
    for (const { clave, valor } of secretos) if (contenido.includes(valor)) problemas.push(`valor de ${clave} dentro de ${rel}`);
    if (rastros.some((r) => contenido.includes(r))) problemas.push(`ruta de esta máquina dentro de ${rel}`);
  }
}
for (const requerido of ['server.js', 'VERSION.json', 'scripts/migrate.mjs', 'scripts/admin-invite.mjs', 'scripts/procesar-foto.mjs', 'drizzle/meta/_journal.json', `${COMPILACION}/BUILD_ID`, 'node_modules/next/package.json']) {
  if (!existsSync(join(etapa, requerido))) problemas.push(`falta ${requerido}`);
}
if (elf < 2) problemas.push('faltan los binarios de sharp para linux-x64');
for (const [enlace, destino] of enlaces) {
  if (!existsSync(resolve(etapa, dirname(enlace), destino))) problemas.push(`enlace roto: ${enlace} → ${destino}`);
}
if (problemas.length) fallar(`el contenido no pasó la revisión:\n  - ${[...new Set(problemas)].join('\n  - ')}`);

// ---------------------------------------------------------------------------------------------------
// 9. .tar.gz (formato GNU, escrito acá para que salga igual en Windows y en Linux)
// ---------------------------------------------------------------------------------------------------
function cabecera(ruta, { tamano = 0, tipo = '0', destino = '', modo = 0o644 }) {
  const b = Buffer.alloc(512);
  const campo = (texto, desde, largo) => {
    if (Buffer.byteLength(texto) > largo) throw new Error(`campo demasiado largo: ${texto}`);
    b.write(texto, desde, 'utf8');
  };
  const octal = (n, desde, largo) => b.write(n.toString(8).padStart(largo - 1, '0'), desde, 'ascii');
  campo(ruta, 0, 100);
  octal(modo, 100, 8); octal(0, 108, 8); octal(0, 116, 8); octal(tamano, 124, 12);
  octal(Math.floor(Date.parse(version.fecha) / 1000), 136, 12);
  b.write('        ', 148, 'ascii');
  b.write(tipo, 156, 'ascii');
  campo(destino, 157, 100);
  b.write('ustar  \0', 257, 'ascii');
  campo('root', 265, 32); campo('root', 297, 32);
  octal(b.reduce((suma, byte) => suma + byte, 0), 148, 7);
  b[155] = 0x20;
  return b;
}
const relleno = (n) => Buffer.alloc((512 - (n % 512)) % 512);
function* entrada(ruta, opciones, datos) {
  if (Buffer.byteLength(ruta) > 100) {
    // Nombre largo al estilo GNU: una entrada previa lleva la ruta completa.
    const largo = Buffer.from(`${ruta}\0`);
    yield cabecera('././@LongLink', { tamano: largo.length, tipo: 'L' });
    yield largo;
    yield relleno(largo.length);
    yield cabecera(ruta.slice(0, 100), opciones);
  } else {
    yield cabecera(ruta, opciones);
  }
  if (datos) { yield datos; yield relleno(datos.length); }
}

const tarGz = join(salida, `${nombre}.tar.gz`);
const carpetas = new Set();
for (const ruta of [...archivos.map((a) => posix(relative(etapa, a))), ...enlaces.keys()]) {
  for (let c = dirname(ruta); c !== '.'; c = dirname(c)) carpetas.add(c);
}
const orden = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const gzip = createGzip({ level: 9 });
const escrito = new Promise((ok, mal) => gzip.pipe(createWriteStream(tarGz)).on('finish', ok).on('error', mal));
const escribir = async (trozos) => {
  for (const trozo of trozos) if (!gzip.write(trozo)) await new Promise((seguir) => gzip.once('drain', seguir));
};
for (const carpeta of [...carpetas].sort(orden)) await escribir(entrada(`${carpeta}/`, { tipo: '5', modo: 0o755 }));
for (const ruta of archivos.map((a) => posix(relative(etapa, a))).sort(orden)) {
  const datos = readFileSync(join(etapa, ruta));
  await escribir(entrada(ruta, { tamano: datos.length }, datos));
}
// Los enlaces van al final: cuando se extraen, su destino ya existe.
for (const [ruta, destino] of [...enlaces].sort(([a], [b]) => orden(a, b))) await escribir(entrada(ruta, { tipo: '2', destino, modo: 0o777 }));
gzip.end(Buffer.alloc(1024));
await escrito;

const huella = createHash('sha256').update(readFileSync(tarGz)).digest('hex');
writeFileSync(`${tarGz}.sha256`, `${huella}  ${nombre}.tar.gz\n`);
// Lo lee ops/desplegar.sh.
writeFileSync(join(salida, 'ultimo.txt'), `archivo=${posix(tarGz)}\nnombre=${nombre}\ncommit=${commit}\nsha256=${huella}\nsucio=${sucio ? 1 : 0}\n`);

const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
console.log(`
Paquete listo: ${tarGz}
  versión ${pkg.version} · commit ${commit}${sucio ? ' · CON CAMBIOS SIN CONFIRMAR' : ''} · ${permitidas.size ? `${permitidas.size} archivos de fotos con permiso` : 'ninguna foto a la vista'}
  ${archivos.length} archivos, ${enlaces.size} enlaces · ${mb(archivos.reduce((t, a) => t + statSync(a).size, 0))} sin comprimir · ${mb(statSync(tarGz).size)} comprimido
  sharp: ${binarios.join(', ')} (${elf} binarios ELF x86-64)
  sha256 ${huella}`);
