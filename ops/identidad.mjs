// Control de identidad del negocio: que el sitio, el código y el entorno hablen SOLO de este negocio.
//
// Compara contra identidad.json, la lista de lo autorizado acá (dominio, WhatsApp, teléfonos, correos, redes y
// códigos de medición). Todo lo que aparezca y no esté en esa lista es un cruce, venga de donde venga: no hace
// falta conocer ni nombrar a ningún otro negocio.
//
//   node identidad.mjs codigo                      busca datos ajenos en el código y el contenido del proyecto
//   node identidad.mjs sitio [url]                 recorre el sitio publicado (por defecto, https://<dominio>)
//   node identidad.mjs rutas                       que el dominio, www y http lleven a este negocio, varias veces seguidas
//   node identidad.mjs entorno <archivo.env>       dominio, puerto, base y medición del archivo de entorno (sin mostrar valores)
//   node identidad.mjs comparar a.json b.json …    que dos negocios no declaren el mismo dato (al sumar uno nuevo)
//
// Opciones: --identidad <archivo> · --paginas <n> (tope del recorrido, 300).
// Solo lee: no envía formularios, no toca enlaces de contacto ni ejecuta la medición del sitio.
// Códigos de salida: 0 todo propio · 1 hay un cruce · 2 no se pudo comprobar todo (uso, archivo o
// conexión) · 3 sin cruces, pero falta el WhatsApp propio. Con IDENTIDAD_OCULTAR=1 los datos ajenos salen tapados: para
// los registros públicos.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { request as pedirHttp } from 'node:http';
import { request as pedirHttps } from 'node:https';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const soloDigitos = (texto) => String(texto).replace(/%[0-9a-f]{2}/gi, ' ').replace(/\D/g, '');
/** Los 10 dígitos de área y número: iguales con o sin +54, 9 de celular o 0. Otro largo queda como está. */
export const telefono = (texto) => {
  const d = soloDigitos(texto);
  return d.length >= 10 && d.length <= 13 ? d.slice(-10) : d;
};
const minusculas = (texto) => String(texto).trim().toLowerCase();

/** Lo que se busca: cómo se encuentra y cómo se compara. `campo` es la lista autorizada en identidad.json. */
const TIPOS = [
  { campo: 'whatsapp', nombre: 'WhatsApp', igual: telefono, busca: /(?:wa\.me\/|whatsapp\.com\/send\/?\?(?:[^"'\s<>]{0,300}?&)?phone=|whatsapp:\/\/send\/?\?(?:[^"'\s<>]{0,300}?&)?phone=)(?:\+|%2B|%20)*(\d(?:(?:[().-]|%(?:20|28|29|2D)){0,3}\d){7,14})/gi },
  // Enlaces que abren un chat sin mostrar el número: no se puede saber de quién son, así que se declaran.
  { campo: 'enlaces', nombre: 'Enlace de WhatsApp', igual: minusculas, busca: /((?:wa\.link|chat\.whatsapp\.com|wa\.me\/(?:message|qr|c)|whatsapp\.com\/channel)\/[\w-]{4,60})/gi },
  { campo: 'telefonos', nombre: 'Teléfono', igual: telefono, busca: /\btel:((?:\+|%2B)?(?:[\d().\s-]|%(?:20|28|29|2D)){8,40}\d)/gi },
  // Sueltos, como quedan en un archivo de contenido o en los datos de la página: "whatsapp": "549…", "instagram": "usuario".
  { campo: 'telefonos', nombre: 'Celular', igual: telefono, busca: /(?<![\w.,/+=-])\+?(549\d{10})(?![\w.-])/g },
  // Dos años seguidos («11 2026-2027») son una fecha.
  { campo: 'telefonos', nombre: 'Teléfono escrito', igual: telefono, busca: /(?<![\w.,/%=-])((?:\+?54[\s.-]?(?:9[\s.-]?)?)?(?:\(0?11\)|\(54[\s-]?11\)|0?11)[\s.-]{0,3}(?!(?:19|20)\d\d[\s.-]?(?:19|20)\d\d)\d{4}[\s.-]?\d{4})(?![\w-]|\.\d)/g },
  { campo: 'correos', nombre: 'Correo', igual: minusculas, busca: /\b(?:e?mail|correo|supportEmail)\\?["']?\s*:\s*\\?["']([^"'\s<>\\]+@[^"'\s<>\\]+\.[a-z]{2,})\\?["']/gi },
  { campo: 'instagram', nombre: 'Instagram', igual: minusculas, busca: /["']instagram\\?["']\s*:\s*\\?["']@?([a-z0-9._]{2,30})\\?["']/gi },
  { campo: 'correos', nombre: 'Correo', igual: minusculas, busca: /\bmailto:([^"'?\s<>\\]+@[^"'?\s<>\\]+)/gi },
  { campo: 'instagram', nombre: 'Instagram', igual: minusculas, busca: /instagram\.com\/(?!(?:p|reel|reels|explore|accounts|stories|tv|sharer|developer|legal|about)\b)([a-z0-9._]{2,30})/gi },
  { campo: 'instagram', nombre: 'Instagram', igual: minusculas, busca: /\big\.me\/m\/([a-z0-9._]{2,30})/gi },
  { campo: 'facebook', nombre: 'Facebook', igual: minusculas, busca: /(?<![\w.])m\.me\/([a-z0-9._-]{3,60})/gi },
  { campo: 'facebook', nombre: 'Facebook', igual: minusculas, busca: /(?<![\w.])(?:www\.|m\.)?facebook\.com\/(?!(?:tr|sharer|share|dialog|plugins|policy|privacy|legal|business|help|settings|ads)\b|v\d)([a-z0-9._-]{3,60})/gi },
  { campo: 'tiktok', nombre: 'TikTok', igual: minusculas, busca: /tiktok\.com\/@([a-z0-9._]{2,30})/gi },
  { campo: 'google_analytics', nombre: 'Google Analytics', igual: (t) => t, busca: /(?<![A-Za-z0-9-])(G-[A-Z0-9]{8,12})(?![A-Za-z0-9-])/g },
  { campo: 'google_ads', nombre: 'Google Ads', igual: (t) => t, busca: /(?<![A-Za-z0-9-])(AW-\d{8,12})(?!\d)/g },
  { campo: 'tag_manager', nombre: 'Tag Manager', igual: (t) => t, busca: /(?<![A-Za-z0-9-])(GTM-[A-Z0-9]{5,9})(?![A-Za-z0-9-])/g },
  { campo: 'meta_pixel', nombre: 'Píxel de Meta', igual: (t) => t, busca: /(?:fbq\(\s*["']init["']\s*,\s*["']|facebook\.com\/tr\/?\?id=)(\d{10,20})/g },
  { campo: 'tiktok_pixel', nombre: 'Píxel de TikTok', igual: (t) => t, busca: /ttq\.load\(\s*["']([A-Z0-9]{12,30})/g },
  // El píxel guardado en una constante y cargado después: pixelId = "…".
  { campo: 'meta_pixel', nombre: 'Píxel de Meta', igual: (t) => t, busca: /(?:[Pp]ixel|PIXEL)\w{0,20}["']?\s*[:=]\s*["'](\d{14,17})["']/g },
  { campo: 'tiktok_pixel', nombre: 'Píxel de TikTok', igual: (t) => t, busca: /(?:[Pp]ixel|PIXEL)\w{0,20}["']?\s*[:=]\s*["'](?=[A-Z0-9]*[A-Z])([A-Z0-9]{18,22})["']/g },
];
export const CAMPOS = [...new Set(TIPOS.map((t) => t.campo))];

const DOMINIO = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

/** Lee y valida identidad.json: un archivo incompleto no puede dar un «todo bien». */
export function leerIdentidad(archivo) {
  const id = JSON.parse(readFileSync(archivo, 'utf8'));
  const faltas = [];
  if (typeof id.negocio !== 'string' || id.negocio.trim().length < 3) faltas.push('negocio');
  if (typeof id.dominio !== 'string' || !DOMINIO.test(id.dominio)) faltas.push('dominio');
  for (const campo of CAMPOS) if (!Array.isArray(id[campo]) || id[campo].some((v) => typeof v !== 'string' || !v.trim())) faltas.push(campo);
  if (Array.isArray(id.whatsapp) && !id.whatsapp.length) faltas.push('whatsapp (al menos uno)');
  if (faltas.length) throw new Error(`${archivo}: falta o está mal: ${faltas.join(', ')}`);
  return id;
}

/** Texto con las formas en que un mismo dato viaja en HTML y en JavaScript: entidades, barras escapadas y \u0026. */
const legible = (texto) => texto
  .replace(/\\u002[fF]/g, '/').replace(/\\u0026/g, '&').replace(/\\u003[dD]/g, '=').replace(/\\\//g, '/')
  .replace(/&amp;|&#38;|&#x26;/gi, '&').replace(/&#x2F;|&#47;/gi, '/').replace(/&#x40;|&#64;/gi, '@')
  // El espacio que no corta y el separador que React deja entre dos textos.
  .replace(/&nbsp;|&#160;|&#xA0;|\u00a0/gi, ' ').replace(/<!-- -->/g, '');

/** Datos de contacto o medición de `texto` que no son de este negocio. `ejemplos`: valores de muestra del código. */
export function ajenos(texto, identidad, { ejemplos = [] } = {}) {
  const limpio = legible(texto);
  const encontrados = new Map();
  for (const tipo of TIPOS) {
    // Un número de WhatsApp propio también vale como teléfono y al revés solo si está declarado como tal.
    const lista = tipo.campo === 'telefonos' ? [...identidad.telefonos, ...identidad.whatsapp] : identidad[tipo.campo];
    // Cuentas nombradas como crédito de una foto o producción: son ajenas, pero están a propósito.
    const creditos = tipo.campo === 'instagram' ? identidad.creditos ?? [] : [];
    const propios = new Set([...lista, ...creditos, ...ejemplos].map(tipo.igual));
    for (const m of limpio.matchAll(tipo.busca)) {
      let valor = m[1].trim();
      if (tipo.campo === 'correos') { try { valor = decodeURIComponent(valor); } catch { /* se compara como vino */ } }
      // El punto final es de la oración, no del usuario de la red social.
      if (tipo.igual === minusculas) valor = valor.replace(/\.+$/, '');
      // Un mismo número encontrado de dos formas se informa una vez.
      const clave = `${tipo.igual === telefono ? 'número' : tipo.nombre}|${tipo.igual(valor)}`;
      if (!propios.has(tipo.igual(valor)) && !encontrados.has(clave)) encontrados.set(clave, { tipo: tipo.nombre, valor });
    }
  }
  return [...encontrados.values()];
}

// ---------------------------------------------------------------------------------------------------------
// Código y contenido del proyecto
const TEXTO = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.html', '.css', '.md', '.mdx', '.astro', '.svg', '.txt', '.xml', '.conf', '.sql', '.yml', '.yaml', '.sh']);
const SALTEAR = new Set(['node_modules', '.git', '.next', '.next-servidor', 'dist', 'coverage', 'test-results', 'playwright-report', 'tests', '__tests__', 'e2e']);

function* archivos(ruta) {
  if (statSync(ruta).isFile()) { yield ruta; return; }
  for (const e of readdirSync(ruta, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SALTEAR.has(e.name)) yield* archivos(join(ruta, e.name)); }
    else if (e.isFile() && TEXTO.has(extname(e.name).toLowerCase()) && !/\.(?:test|spec)\.\w+$/.test(e.name)) yield join(ruta, e.name);
  }
}

export function revisarCodigo(raiz, identidad) {
  const { carpetas = [], ejemplos = [] } = identidad.codigo ?? {};
  if (!carpetas.length) throw new Error('identidad.json no dice qué carpetas revisar (codigo.carpetas)');
  const cruces = [];
  let revisados = 0;
  for (const carpeta of carpetas) {
    for (const archivo of archivos(join(raiz, carpeta))) {
      revisados += 1;
      for (const a of ajenos(readFileSync(archivo, 'utf8'), identidad, { ejemplos })) cruces.push({ donde: relative(raiz, archivo).replaceAll('\\', '/'), ...a });
    }
  }
  if (!revisados) throw new Error('no se encontró ningún archivo para revisar');
  return { cruces, revisados };
}

// ---------------------------------------------------------------------------------------------------------
// Entorno del servidor. Los valores no se muestran nunca: solo qué clave no corresponde.
export function leerEntorno(texto) {
  const valores = new Map();
  /** Claves con dos valores distintos: cada programa podría tomar uno. */
  valores.dudosas = new Set();
  for (const cruda of texto.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(cruda);
    if (!m) continue;
    const valor = m[2].replace(/^(["'])(.*)\1$/, '$2');
    if (valores.has(m[1]) && valores.get(m[1]) !== valor) valores.dudosas.add(m[1]);
    valores.set(m[1], valor);
  }
  return valores;
}

export function revisarEntorno(valores, identidad) {
  const s = identidad.servidor ?? {};
  const claves = s.claves ?? {};
  // Sin saber qué claves mirar no hay nada comprobado: no puede salir «BIEN».
  if (!claves.direccion || !claves.base) throw new Error('identidad.json no dice qué claves del entorno revisar (servidor.claves.direccion y .base)');
  const cruces = [];
  const mal = (clave, que) => cruces.push({ donde: clave, tipo: 'Entorno', valor: que });
  for (const clave of [claves.direccion, claves.base, claves.puerto, ...Object.keys(claves.medicion ?? {})]) if (valores.dudosas?.has(clave)) mal(clave, 'está dos veces con valores distintos');
  const url = (clave) => { try { return new URL(valores.get(clave)); } catch { return null; } };
  const direccion = url(claves.direccion);
  if (direccion?.protocol !== 'https:' || direccion.hostname !== identidad.dominio) mal(claves.direccion, `no es https://${identidad.dominio}`);
  const base = url(claves.base);
  if (!base || decodeURIComponent(base.pathname.slice(1)) !== s.base) mal(claves.base, `no apunta a la base ${s.base}`);
  // El puerto puede faltar: la aplicación usa el suyo.
  if (claves.puerto && valores.get(claves.puerto) && valores.get(claves.puerto) !== String(s.puerto)) mal(claves.puerto, `no es ${s.puerto}`);
  for (const [clave, campo] of Object.entries(claves.medicion ?? {})) {
    const valor = valores.get(clave);
    if (valor && !identidad[campo].includes(valor)) mal(clave, `no figura en ${campo}`);
  }
  return cruces;
}

// ---------------------------------------------------------------------------------------------------------
// Sitio publicado
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function pedir(url) {
  let ultimo = '';
  for (let intento = 1; intento <= 4; intento += 1) {
    try {
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'control-de-identidad' } });
      if (r.status === 429 || r.status >= 502) { ultimo = String(r.status); await espera(1500 * intento); continue; }
      return { estado: r.status, texto: await r.text(), destino: r.headers.get('location') };
    } catch (error) {
      ultimo = String(error.cause?.code ?? error.message);
      await espera(800 * intento);
    }
  }
  throw new Error(`${url} no respondió (${ultimo})`);
}

const nombreSimple = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Sitios donde el dato que importa es la cuenta o el número, que ya se revisan arriba, y el vocabulario de los datos estructurados. */
const CONOCIDOS = ['schema.org', 'wa.me', 'wa.link', 'whatsapp.com', 'instagram.com', 'ig.me', 'facebook.com', 'm.me', 'tiktok.com'];
/** Dominios de otros a los que la página manda (enlaces, formularios, marcos y datos estructurados) sin estar en `externos`. */
export function dominiosAjenos(html, identidad) {
  const permitidos = [identidad.dominio, ...CONOCIDOS, ...(identidad.externos ?? [])];
  const texto = legible(html);
  const direcciones = [...texto.matchAll(/<(?:a|area|form|iframe)\b[^>]*?\s(?:href|action|src)=["'](https?:\/\/[^"']+)["']/gi)].map((m) => m[1]);
  for (const g of texto.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) for (const m of g[1].matchAll(/"(https?:\/\/[^"]+)"/gi)) direcciones.push(m[1]);
  const otros = new Set();
  for (const d of direcciones) {
    let host;
    try { host = new URL(d).hostname; } catch { continue; }
    if (!permitidos.some((p) => host === p || host.endsWith(`.${p}`))) otros.add(host);
  }
  return [...otros];
}

export async function revisarSitio(base, identidad, { paginas = 300 } = {}) {
  const origen = new URL(base).origin;
  const cruces = [];
  /** Lo que no se pudo mirar: no tapa un cruce encontrado, pero tampoco deja decir «BIEN». */
  const pendientes = [];
  let tope = false;
  const ejemplos = identidad.codigo?.ejemplos ?? [];
  const vistas = new Set();
  const guiones = new Set();
  const cola = [];
  const sumar = (ruta) => { if (vistas.has(ruta)) return; if (vistas.size >= paginas) { tope = true; return; } vistas.add(ruta); cola.push(ruta); };
  const contactos = new Set();
  sumar('/');
  for (const ruta of identidad.sitio?.rutas ?? []) sumar(ruta);
  const mapa = await pedir(`${origen}/sitemap.xml`);
  if (mapa.estado !== 200) pendientes.push(`/sitemap.xml devolvió ${mapa.estado}`);
  for (const m of mapa.texto.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const u = new URL(legible(m[1]), origen);
    if (u.hostname !== identidad.dominio && u.origin !== origen) { cruces.push({ donde: '/sitemap.xml', tipo: 'Dominio', valor: u.hostname }); continue; }
    if (!/\.xml$/.test(u.pathname)) sumar(u.pathname);
  }
  const revisar = async (ruta) => {
    let r = await pedir(origen + ruta);
    // Una redirección dentro del mismo sitio se sigue una vez (barra final). Al contacto propio está bien; a otro lado es un cruce.
    if (r.estado >= 300 && r.estado < 400 && r.destino) {
      const u = new URL(r.destino, origen + ruta);
      if (u.origin !== origen && u.hostname !== identidad.dominio) {
        const otros = ajenos(u.href, identidad);
        for (const a of otros) cruces.push({ donde: ruta, ...a });
        const contacto = TIPOS.some((t) => [...u.href.matchAll(t.busca)].length);
        if (!contacto) cruces.push({ donde: ruta, tipo: 'Redirección', valor: u.hostname });
        return;
      }
      r = await pedir(origen + u.pathname + u.search);
    }
    // Una página que ya no está (un servicio oculto en el panel, un enlace viejo) no muestra nada de nadie.
    if ([404, 410].includes(r.estado) && ruta !== '/') return;
    if (r.estado !== 200) { pendientes.push(`${ruta} devolvió ${r.estado}`); return; }
    for (const a of ajenos(r.texto, identidad, { ejemplos })) cruces.push({ donde: ruta, ...a });
    for (const host of dominiosAjenos(r.texto, identidad)) if (host !== new URL(origen).hostname) cruces.push({ donde: ruta, tipo: 'Dominio enlazado', valor: host });
    const limpio = legible(r.texto);
    for (const m of limpio.matchAll(TIPOS[0].busca)) contactos.add(telefono(m[1]));
    for (const m of limpio.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>|<meta\b[^>]*\bproperty="og:url"[^>]*>/gi)) {
      const valor = /(?:href|content)="([^"]+)"/i.exec(m[0])?.[1];
      if (valor && new URL(valor, origen).hostname !== identidad.dominio && !valor.startsWith(origen)) cruces.push({ donde: ruta, tipo: 'Dirección canónica', valor: new URL(valor, origen).hostname });
    }
    if (ruta === '/' && !nombreSimple(limpio).includes(nombreSimple(identidad.negocio))) cruces.push({ donde: '/', tipo: 'Negocio', valor: `la portada no dice «${identidad.negocio}»` });
    // También las páginas que no figuran en el mapa: se llega a ellas por los enlaces, como una visita.
    for (const m of limpio.matchAll(/<a\b[^>]*\bhref="([^"#]+)"/gi)) {
      let u;
      try { u = new URL(m[1], origen + ruta); } catch { continue; }
      if ((u.origin === origen || u.hostname === identidad.dominio) && !/^\/(?:panel|admin|api|_next)(?:\/|$)|\.\w{2,5}$/.test(u.pathname)) sumar(u.pathname);
    }
    for (const m of r.texto.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)) {
      const u = new URL(legible(m[1]), origen);
      if (u.origin === origen || u.hostname === identidad.dominio) guiones.add(u.pathname + u.search);
    }
  };
  const enTandas = (cuantos, tarea) => Promise.all(Array.from({ length: cuantos }, tarea));
  /** Una página o un archivo que no responde se anota y se sigue con los demás. */
  const seguir = async (tarea) => { try { await tarea(); } catch (error) { pendientes.push(error.message); } };
  while (cola.length) await enTandas(4, async () => { while (cola.length) await seguir(() => revisar(cola.shift())); });
  const porLeer = [...guiones];
  await enTandas(4, async () => {
    while (porLeer.length) {
      const ruta = porLeer.shift();
      await seguir(async () => {
        const r = await pedir(origen + ruta);
        if (r.estado !== 200) { pendientes.push(`${ruta} devolvió ${r.estado}`); return; }
        for (const a of ajenos(r.texto, identidad, { ejemplos })) cruces.push({ donde: ruta, ...a });
      });
    }
  });
  if (tope) pendientes.push(`hay más de ${paginas} páginas: repetí con --paginas y un número mayor`);
  // Un sitio sin ningún WhatsApp propio tampoco está bien: el botón es la vía de contacto.
  // No es un cruce (código 3): una instalación nueva todavía no lo tiene cargado en el panel.
  const falta = !identidad.whatsapp.some((n) => contactos.has(telefono(n)));
  return { cruces, falta, pendientes, paginas: vistas.size, guiones: guiones.size };
}

// ---------------------------------------------------------------------------------------------------------
// Rutas: que cada nombre lleve a este negocio y que un nombre desconocido no muestre a ninguno
/** Un pedido con conexión nueva, sin seguir redirecciones. `nombre`: el que viaja en el certificado (SNI) y en Host. */
export function pedirRuta({ seguro, nombre, conectar = nombre, puerto = seguro ? 443 : 80, comprobarCertificado = true }) {
  return new Promise((ok, mal) => {
    const pedido = (seguro ? pedirHttps : pedirHttp)({
      host: conectar, port: puerto, path: '/', agent: false, headers: { host: nombre, 'user-agent': 'control-de-identidad', connection: 'close' },
      ...(seguro ? { servername: nombre, rejectUnauthorized: comprobarCertificado } : {}),
    }, (r) => {
      const partes = [];
      r.on('data', (d) => partes.push(d));
      r.on('error', mal);
      r.on('end', () => ok({ estado: r.statusCode, destino: r.headers.location ?? null, texto: Buffer.concat(partes).toString('utf8') }));
    });
    pedido.setTimeout(15_000, () => pedido.destroy(new Error('sin respuesta en 15 s')));
    pedido.on('error', mal);
    pedido.end();
  });
}

const DESCONOCIDO = 'nombre-desconocido.invalid';
/** Varias vueltas con conexiones nuevas: una falla que aparece de a ratos no se ve en un solo pedido. */
export async function revisarRutas(identidad, { veces = 5, pedir: hacer = pedirRuta } = {}) {
  const cruces = new Map();
  const pendientes = new Set();
  const cruce = (donde, valor) => cruces.set(`${donde}|${valor}`, { donde, tipo: 'Ruta', valor });
  const deOtroNombre = (error) => error.code === 'ERR_TLS_CERT_ALTNAME_INVALID';
  // Se reintenta un corte suelto, nunca un certificado ajeno: que el segundo intento salga bien no borra lo que se vio.
  const intentar = async (opciones) => {
    try { return await hacer(opciones); } catch (error) { if (deOtroNombre(error)) throw error; await espera(500); return hacer(opciones); }
  };
  const { dominio } = identidad;
  for (let vuelta = 0; vuelta < veces; vuelta += 1) {
    for (const [seguro, nombre] of [[true, dominio], [true, `www.${dominio}`], [false, dominio], [false, `www.${dominio}`]]) {
      const donde = `${seguro ? 'https' : 'http'}://${nombre}/`;
      let r;
      try { r = await intentar({ seguro, nombre }); } catch (error) {
        // Un certificado de otro nombre es lo que se ve cuando el servidor contesta con el sitio equivocado.
        if (deOtroNombre(error)) cruce(donde, 'el certificado es de otro nombre');
        else pendientes.add(`${donde} no respondió (${error.code ?? error.message})`);
        continue;
      }
      if (r.estado === 429 || r.estado >= 500) { pendientes.add(`${donde} devolvió ${r.estado}`); continue; }
      if (r.estado >= 300 && r.estado < 400) {
        const destino = URL.canParse(r.destino ?? '', donde) ? new URL(r.destino, donde) : null;
        if (destino?.protocol !== 'https:' || destino.hostname !== dominio) cruce(donde, `manda a ${destino ? destino.origin : 'ningún lado'}`);
        else if (seguro && nombre === dominio) cruce(donde, 'la portada se redirige');
      } else if (!nombreSimple(legible(r.texto)).includes(nombreSimple(identidad.negocio))) cruce(donde, `no muestra «${identidad.negocio}»`);
      else if (nombre !== dominio || !seguro) cruce(donde, `no redirige a https://${dominio}/`);
    }
    for (const seguro of [true, false]) {
      // Lo esperado es que el servidor corte: el error es la respuesta correcta. Que haya conexión lo prueban los de arriba.
      let r = null;
      try { r = await hacer({ seguro, nombre: DESCONOCIDO, conectar: dominio, comprobarCertificado: false }); } catch { /* cortó */ }
      if (r && r.estado < 400) cruce(`${seguro ? 'https' : 'http'} con un nombre desconocido`, 'el servidor muestra un sitio en vez de cortar');
    }
  }
  return { cruces: [...cruces.values()], pendientes: [...pendientes] };
}

// ---------------------------------------------------------------------------------------------------------
/** Datos que dos negocios declaran a la vez. Para sumar uno nuevo sin que comparta nada por descuido. */
export function repetidos(identidades) {
  const dueños = new Map();
  const cruces = [];
  const anotar = (que, valor, quien) => {
    const clave = `${que}|${valor}`;
    const antes = dueños.get(clave);
    if (antes && antes !== quien) cruces.push({ donde: `${antes} y ${quien}`, tipo: que, valor });
    else dueños.set(clave, quien);
  };
  for (const id of identidades) {
    anotar('dominio', id.dominio, id.negocio);
    for (const n of new Set([...id.whatsapp, ...id.telefonos].map(telefono))) anotar('teléfono', n, id.negocio);
    for (const tipo of TIPOS) if (!['whatsapp', 'telefonos'].includes(tipo.campo)) for (const v of id[tipo.campo]) anotar(tipo.campo, tipo.igual(v), id.negocio);
    for (const clave of ['puerto', 'base', 'carpeta', 'usuario']) if (id.servidor?.[clave]) anotar(clave, String(id.servidor[clave]), id.negocio);
  }
  return cruces;
}

// ---------------------------------------------------------------------------------------------------------
export async function principal(argumentos) {
  const aqui = dirname(fileURLToPath(import.meta.url));
  const sueltos = [];
  let archivo = join(aqui, 'identidad.json');
  let paginas = 300;
  for (let i = 0; i < argumentos.length; i += 1) {
    if (argumentos[i] === '--identidad') archivo = resolve(argumentos[i += 1] ?? '');
    else if (argumentos[i] === '--paginas') paginas = Number(argumentos[i += 1]);
    else if (argumentos[i].startsWith('--')) throw new Error(`opción desconocida: ${argumentos[i]}`);
    else sueltos.push(argumentos[i]);
  }
  if (!Number.isInteger(paginas) || paginas < 1) throw new Error('--paginas tiene que ser un número entero');
  const [orden, ...resto] = sueltos;
  let cruces;
  let falta = false;
  let pendientes = [];
  let resumen;
  if (orden === 'comparar') {
    if (resto.length < 2) throw new Error('comparar necesita al menos dos archivos');
    const ids = resto.map((a) => leerIdentidad(resolve(a)));
    cruces = repetidos(ids);
    resumen = `${ids.length} negocios sin datos en común`;
  } else {
    const identidad = leerIdentidad(archivo);
    console.log(`Identidad: ${identidad.negocio} (${identidad.dominio})`);
    if (orden === 'codigo') {
      const r = revisarCodigo(resolve(dirname(archivo), identidad.codigo?.raiz ?? '..'), identidad);
      cruces = r.cruces;
      resumen = `${r.revisados} archivos, solo datos propios`;
    } else if (orden === 'entorno') {
      if (!resto[0]) throw new Error('falta el archivo de entorno');
      cruces = revisarEntorno(leerEntorno(readFileSync(resto[0], 'utf8')), identidad);
      resumen = 'dominio, base, puerto y medición son los de este negocio';
    } else if (orden === 'sitio') {
      const r = await revisarSitio(resto[0] ?? `https://${identidad.dominio}`, identidad, { paginas });
      ({ cruces, falta, pendientes } = r);
      resumen = `${r.paginas} páginas y ${r.guiones} archivos de código, solo datos propios`;
    } else if (orden === 'rutas') {
      ({ cruces, pendientes } = await revisarRutas(identidad));
      resumen = `el dominio, www y http llevan a ${identidad.negocio}; un nombre desconocido no muestra nada`;
    } else throw new Error('decí qué revisar: codigo, sitio, rutas, entorno o comparar');
  }
  for (const p of pendientes) console.error(`SIN REVISAR  ${p}`);
  if (!cruces.length && pendientes.length) { console.error('No se pudo comprobar todo. Lo que sí se revisó no tiene datos ajenos.'); return 2; }
  if (!cruces.length && falta) { console.error('FALTA  el WhatsApp autorizado no aparece en ninguna página: cargalo en el panel.'); return 3; }
  if (!cruces.length) { console.log(`BIEN  ${resumen}`); return 0; }
  const mostrar = (c) => (process.env.IDENTIDAD_OCULTAR && !['Entorno', 'Negocio'].includes(c.tipo) ? `${c.valor.slice(0, 2)}…${c.valor.slice(-3)}` : c.valor);
  for (const c of cruces) console.error(`CRUCE  ${c.tipo}: ${mostrar(c)} — en ${c.donde}`);
  console.error(`\n${cruces.length} dato(s) que no son de este negocio. No publiques hasta corregirlos.`);
  console.error('Si el dato es propio y cambió a propósito, actualizá identidad.json en el mismo cambio.');
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal(process.argv.slice(2)).then((codigo) => { process.exitCode = codigo; }, (error) => {
    console.error(`No se pudo comprobar la identidad: ${error.message}`);
    process.exitCode = 2;
  });
}
