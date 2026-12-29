// Prueba el paquete tal como va al servidor: lo extrae en una carpeta aparte, corre las migraciones empaquetadas, lo arranca con
// `node server.js` contra una base descartable y recorre el sitio como lo haría una visita.
//
//   node ops/pruebas/probar-paquete.mjs [paquete.tar.gz]      (por defecto, el último que armó scripts/empaquetar.mjs)
//
// En Linux x64 usa el sharp del paquete, el mismo que va al servidor; en otra plataforma (Windows) lo cambia por el de esa
// máquina SOLO dentro de la copia extraída.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deserialize } from 'node:v8';
import pg from 'pg';
import sharp from 'sharp';
import { conBaseTemporal, puertoLibre } from '../../scripts/base-temporal.mjs';
import { arrancar, esperar, extraer, raiz, sharpDeEstaMaquina, ultimoPaquete } from './paquete.mjs';

const DIRECCION = 'https://jennymakeup.com';
const paquete = process.argv[2] ?? ultimoPaquete();
const fallas = [];
const paso = (texto) => console.log(`· ${texto}`);
const comprobar = (que, bien, detalle = '') => { if (bien) paso(que); else { fallas.push(`${que}${detalle ? `: ${detalle}` : ''}`); console.log(`✗ ${que}${detalle ? `: ${detalle}` : ''}`); } };
const carpeta = mkdtempSync(join(tmpdir(), 'jen-paquete-'));

/** Cuánta memoria ocupa el proceso, en MB. */
function memoria(pid) {
  if (process.platform === 'linux') return Math.round(Number(/^VmRSS:\s+(\d+)/m.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1]) / 1024);
  const fila = spawnSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8' }).stdout;
  return Math.round(Number(/"([\d.,]+) K/.exec(fila)?.[1].replace(/[.,]/g, '')) / 1024);
}

await conBaseTemporal(join(carpeta, 'base'), async (DATABASE_URL) => {
  const app = join(carpeta, 'app');
  const { archivos, enlaces } = extraer(paquete, app);
  const version = JSON.parse(readFileSync(join(app, 'VERSION.json'), 'utf8'));
  paso(`Versión ${version.version}, commit ${version.commit.slice(0, 10)}, contenido: ${version.contenido} (${archivos} archivos, ${enlaces} enlaces)`);
  paso(`sharp: ${sharpDeEstaMaquina(app)}`);

  const puerto = String(await puertoLibre());
  const base = `http://127.0.0.1:${puerto}`;
  const entorno = {
    ...process.env, NODE_ENV: 'production', PORT: puerto, HOSTNAME: '127.0.0.1', NEXT_TELEMETRY_DISABLED: '1', APP_ENV: 'produccion', SITE_URL: DIRECCION,
    DATABASE_URL, UPLOADS_DIR: join(carpeta, 'fotos'), ESTADO_DIR: '', APP_SECRET: randomBytes(32).toString('hex'), VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '',
  };
  const correr = (argumentos, extra = {}) => spawnSync(process.execPath, argumentos, { cwd: app, env: { ...entorno, ...extra }, encoding: 'utf8' });

  // --- Lo que corre aparte de la aplicación ---
  const migrar = correr(['scripts/migrate.mjs']);
  comprobar('Las migraciones del paquete corren', migrar.status === 0, migrar.stderr);
  const prueba = "const s=require('sharp');const b=s({create:{width:64,height:48,channels:3,background:'#A8193A'}});Promise.all([b.clone().avif().toBuffer(),b.clone().webp().toBuffer()]).then(([a,w])=>console.log(a.length>0&&w.length>0))";
  comprobar('sharp hace AVIF y WebP', correr(['-e', prueba]).stdout.trim() === 'true');
  const foto = await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#A8193A' } }).jpeg().toBuffer();
  const aparte = spawnSync(process.execPath, ['scripts/procesar-foto.mjs', '{"tarea":"base"}'], { cwd: app, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot }, input: foto, maxBuffer: 32 * 1024 * 1024 });
  comprobar('Las fotos se preparan en un proceso aparte, sin la base ni las claves', aparte.status === 0 && deserialize(aparte.stdout).data?.height === 1200, String(aparte.stderr).slice(0, 500));
  const invitar = correr(['scripts/admin-invite.mjs', '--email=persona@example.com', '--nombre=Persona Ficticia']);
  comprobar('El enlace de invitación sale con la dirección del sitio', invitar.stdout.includes(`${DIRECCION}/panel/invitacion/#`), invitar.stderr);

  // --- La aplicación ---
  let servidor = arrancar(app, entorno);
  const pedir = async (ruta, opciones) => { const r = await fetch(base + ruta, { redirect: 'manual', ...opciones }); return { estado: r.status, cuerpo: await r.text(), cabeceras: r.headers }; };
  /** Como la pasa nginx: otro nombre y https por delante. */
  const comoNginx = (path) => new Promise((ok) => {
    const p = request({ host: '127.0.0.1', port: puerto, path, headers: { host: 'jennymakeup.com', 'x-forwarded-proto': 'https', 'x-forwarded-host': 'jennymakeup.com', 'x-real-ip': '203.0.113.9' }, timeout: 15_000 }, (res) => {
      let cuerpo = '';
      res.setEncoding('utf8').on('data', (d) => { cuerpo += d; }).on('end', () => ok({ estado: res.statusCode, cuerpo, cabeceras: res.headers }));
    });
    // Un desvío interno mal hecho deja a la aplicación llamándose a sí misma sin fin: por eso el límite de tiempo.
    p.on('timeout', () => p.destroy(new Error('no respondió'))).on('error', (e) => ok({ estado: e.message, cuerpo: '', cabeceras: {} })).end();
  });
  try {
    const listo = await esperar(`${base}/api/salud/`);
    comprobar('Arranca y la base responde', listo?.status === 200, servidor.registro);
    comprobar('Dice de dónde sale el contenido', /"contenido":"repositorio"/.test((await pedir('/api/salud/')).cuerpo));

    let portada = '';
    for (const ruta of ['/', '/portfolio/', '/producciones/', '/servicios/', '/sobre-jenny/', '/contacto/', '/privacidad/']) {
      const desde = Date.now();
      const r = await comoNginx(ruta);
      const tardo = Date.now() - desde;
      const desde2 = Date.now();
      await comoNginx(ruta);
      if (ruta === '/') portada = r.cuerpo;
      comprobar(`${ruta} → 200, armada en la visita (${tardo} ms; la segunda, ${Date.now() - desde2} ms)`, r.estado === 200, `${r.estado}\n${servidor.registro.slice(-1500)}`);
      comprobar(`  con su dirección definitiva, sin nada de http ni del sitio viejo${ruta === '/' ? ', y con sus fotos' : ''}`,
        r.cuerpo.includes(`<link rel="canonical" href="${DIRECCION}${ruta}"/>`) && (ruta !== '/' || /\/(fotos|media)\/[^"' ]+\.(avif|webp|jpg)/.test(r.cuerpo)) && !/(?:src|href|action)="http:|netlify/i.test(r.cuerpo));
    }
    comprobar('El WhatsApp y el mail son los de Jenny', portada.includes('https://wa.me/5491154761017') && portada.includes('mailto:jennrojas.makeup@gmail.com'));
    const estatico = /\/_next\/static\/[^"'\\]+\.(?:js|css)/.exec(portada)?.[0];
    comprobar('Los archivos de la compilación están', !!estatico && (await pedir(estatico)).estado === 200 && existsSync(join(app, '.next-servidor', estatico.slice('/_next/'.length))), estatico);
    comprobar('robots.txt y sitemap.xml responden', (await pedir('/robots.txt')).estado === 200 && (await pedir('/sitemap.xml')).estado === 200);
    const vieja = await comoNginx('/images/hero/hero.jpg');
    comprobar('Una foto del sitio viejo lleva al portfolio', [307, 308].includes(vieja.estado) && vieja.cabeceras.location === '/portfolio/', `${vieja.estado} ${vieja.cabeceras.location}`);
    for (const ruta of ['/no-existe/', '/portfolio/no-existe/', '/wp-login.php', '/images/no-existe.jpg/']) {
      const r = await comoNginx(ruta);
      comprobar(`${ruta} → 404`, r.estado === 404 || (r.estado === 308 && (await comoNginx(r.cabeceras.location)).estado === 404), String(r.estado));
    }
    // Una dirección con forma de servicio se busca en la base, y ahí Next contesta 404 con la página vacía hasta que carga el
    // JavaScript. Por eso nginx pide en su lugar esta otra, que viene armada (ops/plantillas/nginx-sitio.conf).
    const noEsta = await comoNginx('/_/no/esta/');
    comprobar('La página de «no está» viene armada, con código 404', noEsta.estado === 404 && /<h1/.test(noEsta.cuerpo) && /name="robots" content="noindex/.test(noEsta.cuerpo), String(noEsta.estado));

    // --- Lo que no se tiene que ver ---
    if (version.contenido === 'repositorio') {
      const publicas = new Set(readdirSync(join(app, 'public', 'fotos')));
      const guardada = readdirSync(join(app, '.fotos')).find((f) => f.endsWith('.webp'));
      const original = readdirSync(join(app, 'contenido', 'fotos', 'originales'))[0];
      const reservadas = readdirSync(join(app, '.fotos')).filter((f) => f.endsWith('.webp') && !publicas.has(f)).slice(0, 5);
      const puertas = [`/.fotos/${guardada}`, `/contenido/fotos/originales/${original}`, `/public/fotos/${guardada}`, ...reservadas.map((f) => `/fotos/${f}`)];
      comprobar('Los originales y las fotos reservadas viajan para la carga inicial, y no hay dirección que los abra', !!guardada && !!original && (await Promise.all(puertas.map(comoNginx))).every((r) => r.estado !== 200));
    }
    // La pantalla de «cargando» ya salió cuando se sabe que no hay sesión: por eso el desvío va dentro de la página.
    for (const ruta of ['/panel/', '/panel/consultas/', '/panel/fotos/']) {
      const panel = await comoNginx(ruta);
      comprobar(`${ruta} sin sesión lleva a ingresar y no muestra nada`, /http-equiv="refresh" content="\d+;url=\/panel\/ingresar\/?"/.test(panel.cuerpo) && !/<h1|Hola|class="menu/.test(panel.cuerpo) && panel.cabeceras['cache-control'] === 'private, no-store', `${panel.estado} ${panel.cuerpo.length}`);
    }
    comprobar('La pantalla de ingreso abre', (await comoNginx('/panel/ingresar/')).estado === 200);

    // --- La tarea diaria, y que un cambio no se pierda al reiniciar ---
    const tarea = (extra) => spawnSync(process.execPath, [join(raiz, 'ops', 'servidor', 'tarea.mjs')], { env: { ...entorno, JEN_INTENTOS: '1', ...extra }, encoding: 'utf8' });
    comprobar('La tarea diaria no se deja llamar con otra clave', tarea({ APP_SECRET: 'x'.repeat(64) }).status === 1);
    const hecha = tarea();
    comprobar('La tarea diaria corre', hecha.status === 0, hecha.stderr);
    const contacto = JSON.stringify({ values: { ...JSON.parse(readFileSync(join(raiz, 'contenido', 'textos.json'), 'utf8')).ajustes.contacto, whatsapp: '5491122334455' } });
    const c = new pg.Client({ connectionString: DATABASE_URL });
    await c.connect();
    try { await c.query("insert into documents (kind, key, draft, published, published_at) values ('ajuste', 'contacto', $1, $1, now())", [contacto]); } finally { await c.end(); }
    comprobar('Con la base cambiada, la tarea diaria renueva las páginas', tarea().status === 0 && (await comoNginx('/privacidad/')).cuerpo.includes('5491122334455'));
    comprobar('Ahora el contenido sale del panel', /"contenido":"panel"/.test((await pedir('/api/salud/')).cuerpo));
    paso(`Memoria con todo recorrido: ${memoria(servidor.proceso.pid)} MB`);
    await servidor.apagar();
    servidor = arrancar(app, entorno);
    await esperar(`${base}/api/salud/`);
    for (const ruta of ['/privacidad/', '/contacto/']) {
      const r = await comoNginx(ruta);
      comprobar(`Después de reiniciar, ${ruta} muestra lo de la base y no lo que había al compilar`, r.estado === 200 && r.cuerpo.includes('5491122334455') && !r.cuerpo.includes('5491154761017'), String(r.estado));
    }
    const errores = servidor.registro.split('\n').filter((l) => /error|⨯/i.test(l));
    comprobar('El registro no tiene errores', errores.length === 0, errores.slice(0, 5).join(' | '));
  } finally {
    await servidor.apagar();
  }
});
// En Windows los archivos tardan un instante en soltarse; si no se puede borrar, queda en la carpeta temporal.
try { rmSync(carpeta, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch { console.log(`  (no se pudo borrar ${carpeta})`); }

if (fallas.length) {
  console.error(`\nEl paquete NO pasó la prueba:\n- ${fallas.join('\n- ')}`);
  process.exit(1);
}
console.log('\nEl paquete arranca, responde y no deja ver lo que no debe.');
