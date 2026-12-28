// Recorre el sitio publicado como lo haría una visita y comprueba lo que tiene que cumplir. Solo lee: no
// envía formularios ni cambia nada.
//
//   node ops/verificar.mjs                          https://jennymakeup.com
//   node ops/verificar.mjs http://127.0.0.1:3300    una copia local (sin las pruebas de dominio, certificado y nginx)
//
// Sale con 0 si todo está bien y con 1 si algo falló. Los avisos (~) no hacen fallar.
import { connect as http2 } from 'node:http2';
import { connect as tls } from 'node:tls';

const DIRECCION = 'https://jennymakeup.com';
const BASE = new URL(process.argv[2] ?? DIRECCION);
const PUBLICADO = BASE.protocol === 'https:';
const DOMINIO = BASE.hostname;
// Los datos con los que se le escribe a Jenny. Si cambian en el panel, se cambian también acá.
const CONTACTO = { WhatsApp: 'https://wa.me/5491154761017', correo: 'mailto:jennrojas.makeup@gmail.com', Instagram: 'https://www.instagram.com/jennyrojas.makeup/' };
// Las que están siempre. Las de cada servicio y cada trabajo se encuentran siguiendo los enlaces.
const FIJAS = ['/', '/portfolio/', '/producciones/', '/servicios/', '/sobre-jenny/', '/contacto/', '/privacidad/'];

let bien = 0;
const fallas = [];
const avisos = [];
const titulo = (t) => console.log(`\n== ${t}`);
const comprobar = (que, ok, detalle = '') => {
  if (ok) { bien += 1; return true; }
  fallas.push(`${que}${detalle ? ` — ${detalle}` : ''}`);
  console.log(`   MAL  ${que}${detalle ? ` — ${detalle}` : ''}`);
  return false;
};
const avisar = (que) => { avisos.push(que); console.log(`   ~    ${que}`); };

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function pedir(ruta, opciones = {}) {
  const url = new URL(ruta, BASE);
  for (let intento = 1; ; intento += 1) {
    const antes = performance.now();
    try {
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20_000), ...opciones, headers: { 'user-agent': 'verificacion-propia', ...opciones.headers } });
      // El servidor limita la frecuencia por dirección: esperar un poco no es una falla del sitio.
      if (r.status === 429 && intento < 5) { await espera(1500 * intento); continue; }
      const cuerpo = Buffer.from(await r.arrayBuffer());
      return { estado: r.status, cabeceras: r.headers, texto: cuerpo.toString('utf8'), bytes: cuerpo.length, ms: performance.now() - antes, destino: r.headers.get('location') };
    } catch (error) {
      if (intento >= 3) return { estado: 0, cabeceras: new Headers(), texto: '', bytes: 0, ms: 0, destino: null, error: String(error.cause?.code ?? error.message) };
      await espera(800);
    }
  }
}
async function enTandas(lista, cuantos, tarea) {
  const cola = [...lista];
  await Promise.all(Array.from({ length: cuantos }, async () => { while (cola.length) await tarea(cola.shift()); }));
}
const cruda = (html) => html.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
const cabecera = (r, nombre) => r.cabeceras.get(nombre) ?? '';

// ---------------------------------------------------------------------------------------------------------
if (PUBLICADO) {
  titulo('Dominio, redirecciones y certificado');
  for (const [desde, hacia] of [
    [`http://${DOMINIO}/portfolio/?a=1`, `https://${DOMINIO}/portfolio/?a=1`],
    [`http://www.${DOMINIO}/portfolio/?a=1`, `https://${DOMINIO}/portfolio/?a=1`],
    [`https://www.${DOMINIO}/portfolio/?a=1`, `https://${DOMINIO}/portfolio/?a=1`],
  ]) {
    const r = await pedir(desde);
    comprobar(`${desde} va en un salto a ${hacia}`, r.estado === 301 && r.destino === hacia, `${r.estado} ${r.destino ?? r.error ?? ''}`);
  }
  const conectar = (opciones) => new Promise((ok) => {
    const s = tls({ host: DOMINIO, port: 443, servername: DOMINIO, ...opciones }, () => { const c = s.getPeerCertificate(); const p = s.getProtocol(); const alpn = s.alpnProtocol; s.destroy(); ok({ c, p, alpn }); });
    s.setTimeout(10_000, () => { s.destroy(); ok(null); });
    s.on('error', () => ok(null));
  });
  const actual = await conectar({ ALPNProtocols: ['h2', 'http/1.1'] });
  if (comprobar('el certificado es válido para el navegador', Boolean(actual))) {
    const dias = Math.floor((new Date(actual.c.valid_to) - Date.now()) / 86_400_000);
    comprobar(`el certificado vence en ${dias} días`, dias > 14);
    comprobar('el certificado cubre el dominio y www', actual.c.subjectaltname.includes(`DNS:${DOMINIO}`) && actual.c.subjectaltname.includes(`DNS:www.${DOMINIO}`), actual.c.subjectaltname);
    comprobar('usa TLS 1.3 y HTTP/2', actual.p === 'TLSv1.3' && actual.alpn === 'h2', `${actual.p} ${actual.alpn}`);
  }
  for (const version of ['TLSv1', 'TLSv1.1']) {
    // SECLEVEL=0: sin eso el propio Node se niega antes de preguntar y la prueba no diría nada del servidor.
    comprobar(`rechaza ${version}`, (await conectar({ minVersion: version, maxVersion: version, ciphers: 'DEFAULT@SECLEVEL=0' })) === null);
  }
}

// ---------------------------------------------------------------------------------------------------------
titulo('Robots y mapa del sitio');
const robots = await pedir('/robots.txt');
const abierto = robots.texto.includes(`Sitemap: ${DIRECCION}/sitemap.xml`);
comprobar('robots.txt responde y deja entrar a los buscadores', robots.estado === 200 && /^User-Agent: \*\s*\nAllow: \/\s*$/im.test(robots.texto), robots.texto.slice(0, 200));
comprobar('robots.txt no señala el panel', !/panel/i.test(robots.texto));
const mapa = await pedir('/sitemap.xml');
const delMapa = [...mapa.texto.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => cruda(m[1]));
comprobar('sitemap.xml responde', mapa.estado === 200 && /<urlset/.test(mapa.texto), `${mapa.estado}`);
comprobar('el mapa solo lista páginas de este dominio, y ninguna del panel', delMapa.every((u) => u.startsWith(`${DIRECCION}/`) && !u.includes('/panel')));
if (!abierto) {
  comprobar('sin permiso para aparecer en Google, el mapa está vacío', delMapa.length === 0, `${delMapa.length} páginas`);
  avisar('el sitio todavía no se ofrece a Google: se prende en el panel cuando Jenny apruebe el contenido');
}

// ---------------------------------------------------------------------------------------------------------
titulo('Páginas públicas');
// Señales de algo a medio armar o de datos de prueba que nunca tendrían que verse en una página real.
const RESTOS = /undefined|\[object Object\]|\bNaN\b|[Ll]orem ipsum|[Ff]icticia|localhost|127\.0\.0\.1|example\.com|\bTODO\b|FIXME|[Nn]etlify/;
const titulos = new Map();
const enlaces = new Map();
const archivos = new Set();
const tiempos = [];
let indexables = 0;
let conFotos = 0;
const vistas = new Set();
const cola = [...FIJAS, ...delMapa.map((u) => new URL(u).pathname)];
async function pagina(ruta) {
  const r = await pedir(ruta, { headers: { 'accept-encoding': 'gzip, br' } });
  if (!comprobar(`${ruta} responde 200`, r.estado === 200, `${r.estado} ${r.error ?? ''}`)) return;
  tiempos.push(r.ms);
  const html = r.texto;
  const visible = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
  const restos = RESTOS.exec(visible);
  comprobar(`${ruta} sin restos ni datos de prueba`, !restos, restos ? `«…${visible.slice(Math.max(0, restos.index - 40), restos.index + 40).replace(/\s+/g, ' ').trim()}…»` : '');
  const nombre = cruda(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '');
  comprobar(`${ruta} tiene título propio`, nombre.length > 5 && !titulos.has(nombre), `«${nombre}» también en ${titulos.get(nombre)}`);
  titulos.set(nombre, ruta);
  comprobar(`${ruta} tiene un solo título principal`, (html.match(/<h1[\s>]/g) ?? []).length === 1);
  comprobar(`${ruta} tiene descripción`, (/<meta name="description" content="([^"]+)"/.exec(html)?.[1] ?? '').length >= 50);
  comprobar(`${ruta} está en español rioplatense`, /<html[^>]*lang="es-AR"/.test(html));
  comprobar(`${ruta} declara su dirección definitiva`, html.includes(`<link rel="canonical" href="${DIRECCION}${ruta}"/>`), /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1]);
  const compartir = cruda(/<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] ?? '');
  comprobar(`${ruta} se ve bien al compartirla (título, imagen y dirección propias)`, /<meta property="og:title" content="[^"]+/.test(html) && compartir.startsWith(`${DIRECCION}/`) && html.includes(`<meta property="og:url" content="${DIRECCION}${ruta}"/>`), compartir || 'sin imagen');
  if (compartir.startsWith(`${DIRECCION}/`)) archivos.add(new URL(compartir).pathname);
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  if (!noindex) indexables += 1;
  comprobar(`${ruta} coincide con lo que dice el mapa`, noindex === !delMapa.includes(`${DIRECCION}${ruta}`), noindex ? 'está en el mapa y pide no aparecer' : 'se ofrece a los buscadores y no está en el mapa');
  comprobar(`${ruta} todas las imágenes tienen texto alternativo`, [...html.matchAll(/<img\b[^>]*>/g)].every((m) => /\balt=/.test(m[0])));
  if (/\/(fotos|media)\/[^"' ]+\.(avif|webp|jpg)/.test(html)) conFotos += 1;
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const datos = JSON.stringify(JSON.parse(m[1]));
      comprobar(`${ruta} los datos para Google no traen reseñas ni calificaciones`, !/"(aggregateRating|review|ratingValue)"/.test(datos));
    } catch (e) { comprobar(`${ruta} datos para Google legibles`, false, e.message); }
  }
  comprobar(`${ruta} no carga nada por http`, !/(?:src|href|action|srcset)="http:/i.test(html), /(?:src|href|action|srcset)="(http:[^"]*)/i.exec(html)?.[1]);
  const csp = cabecera(r, 'content-security-policy');
  comprobar(`${ruta} lleva la política de seguridad`, /default-src 'self'/.test(csp) && /object-src 'none'/.test(csp) && /base-uri 'self'/.test(csp) && /form-action 'self'/.test(csp) && /frame-ancestors 'self'/.test(csp) && !/unsafe-eval/.test(csp), csp.slice(0, 120));
  comprobar(`${ruta} lleva las otras cabeceras de seguridad`, cabecera(r, 'x-content-type-options') === 'nosniff' && /strict-origin/.test(cabecera(r, 'referrer-policy')) && /camera=\(\)/.test(cabecera(r, 'permissions-policy')));
  comprobar(`${ruta} no cuenta con qué está hecho ni deja cookies`, !cabecera(r, 'x-powered-by') && !/\d/.test(cabecera(r, 'server')) && !cabecera(r, 'set-cookie'));
  if (PUBLICADO) {
    comprobar(`${ruta} obliga a usar https`, cabecera(r, 'strict-transport-security') === 'max-age=31536000', cabecera(r, 'strict-transport-security'));
    comprobar(`${ruta} viaja comprimida`, /gzip|br/.test(cabecera(r, 'content-encoding')));
  }
  for (const m of html.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)) {
    const destino = new URL(cruda(m[1]), new URL(ruta, BASE));
    if (destino.origin === BASE.origin || destino.origin === DIRECCION) {
      enlaces.set(destino.pathname + destino.search, ruta);
      if (!/^\/(panel|api|fotos|media)\//.test(destino.pathname) && destino.pathname.endsWith('/')) cola.push(destino.pathname);
    } else enlaces.set(destino.href, ruta);
  }
  for (const m of html.matchAll(/(?:src|href)="(\/(?:_next\/static|fotos|media|tipografias|favicon|icono)[^"]*)"/g)) archivos.add(cruda(m[1]));
  for (const m of html.matchAll(/srcset="([^"]+)"/gi)) for (const p of m[1].split(',')) archivos.add(cruda(p.trim().split(/\s+/)[0]));
  for (const m of html.matchAll(/url\(["']?(\/tipografias\/[^"')]+)/g)) archivos.add(m[1]);
}
while (cola.length) {
  const tanda = [...new Set(cola.splice(0))].filter((r) => !vistas.has(r));
  tanda.forEach((r) => vistas.add(r));
  await enTandas(tanda, 3, pagina);
}
console.log(`   ${vistas.size} páginas: ${[...vistas].join(' ')}`);
console.log(`   ${indexables} abiertas a los buscadores · ${conFotos} con fotos`);
if (conFotos === 0) avisar('ninguna página muestra fotos: todavía no hay ninguna con los dos permisos');

// ---------------------------------------------------------------------------------------------------------
titulo('Contacto');
const todos = [...enlaces.keys()];
const lleva = (u, dato) => u === dato || u.startsWith(`${dato}?`);
for (const [que, dato] of Object.entries(CONTACTO)) comprobar(`${que}: el botón lleva a ${dato}`, todos.some((u) => lleva(u, dato)), todos.filter((u) => !u.startsWith('/')).slice(0, 6).join(' '));
// Ningún otro número ni casilla: serían de otra persona o de una versión anterior. («Mandar este trabajo por WhatsApp» no
// lleva número: lo elige quien lo manda.)
const ajenos = todos.filter((u) => /^(https?:\/\/(wa\.me\/\d|api\.whatsapp\.com)|mailto:|tel:)/.test(u) && !lleva(u, CONTACTO.WhatsApp) && !lleva(u, CONTACTO.correo));
comprobar('no hay ningún otro WhatsApp, teléfono ni correo', ajenos.length === 0, ajenos.join(' '));
const mensajes = todos.filter((u) => lleva(u, CONTACTO.WhatsApp)).map((u) => new URL(u).searchParams.get('text') ?? '');
comprobar('los botones de WhatsApp ya traen el mensaje escrito', mensajes.length > 0 && mensajes.every((m) => /Jenny/.test(m)), mensajes.find((m) => !/Jenny/.test(m)));

// ---------------------------------------------------------------------------------------------------------
titulo('Enlaces y archivos');
const externos = todos.filter((u) => !u.startsWith('/'));
await enTandas(todos.filter((u) => u.startsWith('/')), 4, async (ruta) => {
  const r = await pedir(ruta);
  comprobar(`enlace ${ruta} (en ${enlaces.get(ruta)})`, r.estado === 200, `${r.estado}`);
});
let peso = 0;
await enTandas(archivos, 6, async (ruta) => {
  const r = await pedir(ruta);
  peso += r.bytes;
  comprobar(`archivo ${ruta}`, r.estado === 200 && r.bytes > 0, `${r.estado}`);
  if (PUBLICADO && /^\/(_next\/static|fotos|tipografias)\//.test(ruta)) comprobar(`${ruta} se guarda en el navegador`, /immutable/.test(cabecera(r, 'cache-control')), cabecera(r, 'cache-control') || 'sin cabecera');
});
console.log(`   ${todos.length - externos.length} enlaces internos, ${archivos.size} archivos (${(peso / 1024).toFixed(0)} KB sin repetir)`);
console.log(`   Hacia afuera: ${[...new Set(externos.map((u) => (/^https?:/.test(u) ? new URL(u).hostname : u.split(':')[0])))].join(', ') || 'ninguno'}`);

// ---------------------------------------------------------------------------------------------------------
titulo('Puertas cerradas');
for (const ruta of ['/una-pagina-que-no-existe/', '/portfolio/algo-que-no-existe/', '/a/b/c/', '/wp-login.php', '/images/no-existe.jpg']) {
  let r = await pedir(ruta);
  if (r.estado === 308) r = await pedir(r.destino);
  // Sin nginx adelante, una dirección con forma de servicio trae la página vacía hasta que carga el JavaScript.
  comprobar(`${ruta} responde 404${PUBLICADO ? ' con una página propia, ya armada' : ''}`, r.estado === 404 && (!PUBLICADO || (/<h1/.test(r.texto) && /name="robots" content="noindex/.test(r.texto))), `${r.estado} ${r.error ?? ''}`);
}
for (const ruta of ['/panel/', '/panel/consultas/', '/panel/fotos/', '/panel/trabajos/', '/panel/agenda/', '/panel/carga/', '/panel/mas/', '/panel/mas/ajustes/', '/panel/mas/seguridad/']) {
  const r = await pedir(ruta);
  // El desvío va en la respuesta o, si la pantalla de «cargando» ya había salido, dentro de la página.
  const desvia = [303, 307, 308].includes(r.estado) ? new URL(r.destino ?? '/', BASE).pathname === '/panel/ingresar/' : /http-equiv="refresh" content="\d+;url=\/panel\/ingresar\/?"/.test(r.texto);
  comprobar(`${ruta} sin ingresar lleva a la pantalla de ingreso y no muestra nada`, desvia && !/<h1/.test(r.texto), `${r.estado} ${r.destino ?? ''}`);
  comprobar(`${ruta} no se guarda ni se indexa`, cabecera(r, 'cache-control') === 'private, no-store' && /noindex/.test(cabecera(r, 'x-robots-tag')), `${cabecera(r, 'cache-control')} · ${cabecera(r, 'x-robots-tag')}`);
}
const ingreso = await pedir('/panel/ingresar/');
const cspPanel = cabecera(ingreso, 'content-security-policy');
comprobar('la pantalla de ingreso abre, no se guarda ni se indexa', ingreso.estado === 200 && cabecera(ingreso, 'cache-control') === 'private, no-store' && /noindex/.test(cabecera(ingreso, 'x-robots-tag')), `${ingreso.estado}`);
comprobar('el panel lleva su política estricta', /script-src [^;]*'nonce-/.test(cspPanel) && !/script-src [^;]*'unsafe-(inline|eval)'/.test(cspPanel) && /frame-ancestors 'none'/.test(cspPanel), cspPanel.slice(0, 160));
comprobar('la pantalla de ingreso no carga nada de otros sitios', !/googletagmanager|google-analytics|doubleclick/.test(ingreso.texto + cspPanel));
const accion = await pedir('/api/panel/accion/', { method: 'POST', headers: { origin: BASE.origin, 'content-type': 'application/json' }, body: '{"accion":"fotos.listar","datos":{}}' });
comprobar('una acción del panel sin ingresar se rechaza', [401, 403].includes(accion.estado), `${accion.estado}`);
if (PUBLICADO) for (const ruta of ['/api/salud/', '/api/salud', '/api/tareas/diaria/']) comprobar(`${ruta} no existe desde afuera`, (await pedir(ruta)).estado === 404);
for (const ruta of ['/.env', '/.env.local', '/.git/config', '/app.env', '/VERSION.json', '/package.json', '/drizzle/0000_inicial.sql', '/scripts/migrate.mjs', '/contenido/fotos/catalogo.json', '/contenido/fotos/originales/', '/.fotos/', '/fotos/', '/fotos/..%2f..%2fVERSION.json', '/media/', '/media/..%2fprivadas%2fx.jpg', '/_next/static/', '/_next/static/..%2f..%2f..%2fVERSION.json', '/tipografias/..%2f..%2f..%2fVERSION.json']) {
  let r = await pedir(ruta);
  if (r.estado === 308 && r.destino) r = await pedir(r.destino);
  comprobar(`${ruta} no entrega nada`, [400, 403, 404].includes(r.estado), `${r.estado}`);
}

// ---------------------------------------------------------------------------------------------------------
titulo('Disponibilidad');
const dispo = await pedir('/api/disponibilidad/');
comprobar('/api/disponibilidad/ no lleva nombres, teléfonos, correos ni direcciones', !/"(phone|email|address|name|notes|telefono|direccion|nombre|clienta)"/i.test(dispo.texto));
if (dispo.estado === 404) console.log('   El calendario público está apagado: no contesta nada.');
else comprobar('/api/disponibilidad/ responde con datos ordenados', dispo.estado === 200 && /json/.test(cabecera(dispo, 'content-type')), `${dispo.estado}`);

// ---------------------------------------------------------------------------------------------------------
titulo('Tiempo de respuesta');
const portada = [];
for (let i = 0; i < 7; i += 1) portada.push((await pedir('/')).ms);
const mediana = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0;
console.log(`   Portada: ${mediana(portada).toFixed(0)} ms · todas las páginas: ${mediana(tiempos).toFixed(0)} ms (mediana, documento completo)`);
if (mediana(portada) > 800) avisar(`la portada tarda ${mediana(portada).toFixed(0)} ms en llegar`);

// ---------------------------------------------------------------------------------------------------------
// Varias visitas nuevas a la vez desde la misma dirección, con mala señal: piden todo junto y cada descarga queda
// abierta un rato largo. Es lo que ve el servidor cuando varios celulares de la misma compañía entran a la vez.
if (PUBLICADO) {
  titulo('Visitas con mala señal');
  await espera(6000); // que lo pedido hasta acá no cuente para los límites
  const VISITAS = 3;
  const todo = ['/', '/portfolio/', ...[...archivos].filter((a) => /^\/(_next|tipografias|favicon|icono|fotos)/.test(a)).slice(0, 40)];
  const visita = () => new Promise((listo) => {
    // Con una ventana de 1 KB el servidor manda el principio de cada archivo y espera, como con una conexión lenta.
    const sesion = http2(BASE.origin, { settings: { initialWindowSize: 1024 } });
    const estados = [];
    const terminar = () => { clearTimeout(plazo); sesion.destroy(); listo([...estados, ...Array(todo.length - estados.length).fill('sin respuesta')]); };
    const plazo = setTimeout(terminar, 20_000);
    sesion.on('error', terminar);
    for (const ruta of todo) {
      const pedido = sesion.request({ ':path': ruta, 'user-agent': 'verificacion-propia', 'accept-encoding': 'gzip' });
      pedido.on('error', () => {});
      pedido.on('response', (cabeceras) => { estados.push(cabeceras[':status']); if (estados.length === todo.length) terminar(); });
    }
  });
  const estados = (await Promise.all(Array.from({ length: VISITAS }, visita))).flat();
  const frenados = estados.filter((e) => e !== 200);
  comprobar(`${VISITAS} visitas a la vez con mala señal reciben sus ${todo.length} archivos`, frenados.length === 0, `${frenados.length} de ${estados.length} no llegaron (${[...new Set(frenados)].join(', ')})`);
}

console.log(`\n${bien} comprobaciones bien, ${fallas.length} mal, ${avisos.length} avisos.`);
if (fallas.length) { console.log(fallas.map((f) => `- ${f}`).join('\n')); process.exitCode = 1; }
