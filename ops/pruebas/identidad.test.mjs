// Pruebas del control de identidad (ops/identidad.mjs), con negocios inventados y un sitio de mentira local.
//   node --test ops/pruebas/identidad.test.mjs
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ajenos, CAMPOS, leerEntorno, leerIdentidad, pedirRuta, principal, repetidos, revisarCodigo, revisarEntorno, revisarRutas, revisarSitio, telefono } from '../identidad.mjs';

const GUION = join(dirname(fileURLToPath(import.meta.url)), '..', 'identidad.mjs');
const vacia = Object.fromEntries(CAMPOS.map((c) => [c, []]));
const UNO = {
  ...vacia, negocio: 'Negocio Uno', dominio: 'uno.example', whatsapp: ['5491130000001'], telefonos: ['541130000001'], correos: ['hola@uno.example'],
  instagram: ['negocio.uno'], google_analytics: ['G-UNOUNO0001'], google_ads: ['AW-1000000001'], meta_pixel: ['100000000000001'],
  servidor: { puerto: 4001, base: 'uno', carpeta: '/srv/uno', claves: { direccion: 'URL', base: 'DB', puerto: 'PORT', medicion: { GA: 'google_analytics' } } },
};
const AJENO = '5491130000002';
const valores = (texto, extra) => ajenos(texto, UNO, extra).map((a) => `${a.tipo}: ${a.valor}`);
const temporal = mkdtempSync(join(tmpdir(), 'identidad-'));
after(() => rmSync(temporal, { recursive: true, force: true }));

describe('ajenos', () => {
  test('los datos propios pasan, escritos de cualquier forma', () => {
    assert.deepEqual(valores(`<a href="https://wa.me/5491130000001?text=Hola">+54 9 11 3000-0001</a><a href="tel:+541130000001">(011) 3000-0001</a>
      <a href="mailto:Hola@Uno.example">x</a><a href="https://www.instagram.com/Negocio.Uno/">x</a> gtag('config','G-UNOUNO0001'); 'AW-1000000001/abc' fbq('init', '100000000000001')`), []);
  });

  for (const [que, texto, esperado] of [
    ['wa.me', `https://wa.me/${AJENO}?text=hola`, `WhatsApp: ${AJENO}`],
    ['wa.me con +', `https://wa.me/+${AJENO}`, `WhatsApp: ${AJENO}`],
    ['api.whatsapp.com', `https://api.whatsapp.com/send?phone=${AJENO}&text=x`, `WhatsApp: ${AJENO}`],
    ['el teléfono después de otro parámetro, con &amp;', `https://api.whatsapp.com/send/?text=x&amp;phone=${AJENO}`, `WhatsApp: ${AJENO}`],
    ['whatsapp://', `whatsapp://send?phone=${AJENO}`, `WhatsApp: ${AJENO}`],
    ['barras escapadas en JavaScript', `"https:\\/\\/wa.me\\/${AJENO}"`, `WhatsApp: ${AJENO}`],
    ['barras \\u002F', `"https:\\u002F\\u002Fwa.me\\u002F${AJENO}"`, `WhatsApp: ${AJENO}`],
    ['wa.me con guiones', 'https://wa.me/54-9-11-3000-0002', 'WhatsApp: 54-9-11-3000-0002'],
    ['wa.me con espacios', 'https://wa.me/%2054%209%2011%203000%200002?text=x', 'WhatsApp: 54%209%2011%203000%200002'],
    ['un enlace corto de WhatsApp', 'https://wa.link/abc123', 'Enlace de WhatsApp: wa.link/abc123'],
    ['un enlace de WhatsApp Business', 'https://wa.me/message/ABCDEF123', 'Enlace de WhatsApp: wa.me/message/ABCDEF123'],
    ['un grupo de WhatsApp', 'https://chat.whatsapp.com/AbCdEf', 'Enlace de WhatsApp: chat.whatsapp.com/AbCdEf'],
    ['tel: con espacios', 'href="tel:+54%2011%203000%200002"', 'Teléfono: +54%2011%203000%200002'],
    ['un número todo junto', 'Llamanos al 1130000002', 'Teléfono escrito: 1130000002'],
    ['un número con puntos', 'al 11.3000.0002.', 'Teléfono escrito: 11.3000.0002'],
    ['un número con el 54 entre paréntesis', '(54 11) 3000-0002', 'Teléfono escrito: (54 11) 3000-0002'],
    ['un número partido por React', '+54 9 11<!-- --> 3000-0002', 'Teléfono escrito: +54 9 11 3000-0002'],
    ['un número con espacio que no corta', '11&nbsp;3000-0002', 'Teléfono escrito: 11 3000-0002'],
    ['un chat de Instagram', 'https://ig.me/m/negocio.dos', 'Instagram: negocio.dos'],
    ['un chat de Messenger', 'https://m.me/negociodos', 'Facebook: negociodos'],
    ['un píxel de Meta en una constante', 'const PIXEL_ID="200000000000002"', 'Píxel de Meta: 200000000000002'],
    ['un píxel de TikTok en una constante', '{pixelId:"CDOSDOSDOSDOS0000200"}', 'Píxel de TikTok: CDOSDOSDOSDOS0000200'],
    ['tel:', 'href="tel:+541130000002"', 'Teléfono: +541130000002'],
    ['un número escrito a la vista', 'Llamanos al 11 3000-0002.', 'Teléfono escrito: 11 3000-0002'],
    ['un celular suelto en un archivo de contenido', `"whatsapp": "${AJENO}"`, `Celular: ${AJENO}`],
    ['un celular en los datos escapados de la página', `\\"whatsapp\\":\\"${AJENO}\\"`, `Celular: ${AJENO}`],
    ['un correo suelto', '"email": "hola@dos.example"', 'Correo: hola@dos.example'],
    ['un usuario de Instagram suelto', '"instagram": "@negocio.dos"', 'Instagram: negocio.dos'],
    ['un correo', 'mailto:hola@dos.example?subject=x', 'Correo: hola@dos.example'],
    ['un Instagram', 'https://instagram.com/negocio.dos', 'Instagram: negocio.dos'],
    ['un Facebook', 'https://www.facebook.com/negociodos', 'Facebook: negociodos'],
    ['un TikTok', 'https://www.tiktok.com/@negocio.dos', 'TikTok: negocio.dos'],
    ['otra propiedad de Analytics', "gtag('config','G-DOSDOS0002')", 'Google Analytics: G-DOSDOS0002'],
    ['otra cuenta de Google Ads', "'AW-2000000002/xyz'", 'Google Ads: AW-2000000002'],
    ['otro contenedor', 'gtm.js?id=GTM-ABC1234', 'Tag Manager: GTM-ABC1234'],
    ['otro píxel de Meta', "fbq('init','200000000000002')", 'Píxel de Meta: 200000000000002'],
    ['otro píxel de TikTok', "ttq.load('CDOSDOSDOSDOS00002')", 'Píxel de TikTok: CDOSDOSDOSDOS00002'],
  ]) test(`detecta ${que}`, () => assert.deepEqual(valores(texto), [esperado]));

  test('no confunde identificadores, publicaciones ni direcciones de servicio', () => {
    assert.deepEqual(valores(`9276c4af-1344-4c11-9115-9338e1cb7c4a https://www.instagram.com/p/ABC123/ https://www.facebook.com/tr?ev=PageView
      https://connect.facebook.net/es_LA/fbevents.js https://graph.facebook.com/v20.0/me precio 11.3000 img-11-3000-0002.jpg del 11 2026-2027 id=1130000002 111300000021`), []);
  });

  test('un crédito declarado pasa como Instagram y solo como Instagram', () => {
    const con = { ...UNO, creditos: ['colega', AJENO] };
    assert.deepEqual(ajenos('https://instagram.com/colega', con), []);
    assert.equal(ajenos(`https://wa.me/${AJENO}`, con).length, 1);
  });

  test('telefono: iguala con y sin +54, 9 y 0', () => {
    for (const t of ['5491130000001', '+54 11 3000-0001', '011 3000 0001', '1130000001']) assert.equal(telefono(t), '1130000001');
    assert.notEqual(telefono('5491130000001'), telefono(AJENO));
  });
});

describe('identidad.json', () => {
  test('la de este proyecto es válida y su código no tiene datos ajenos', () => {
    const archivo = join(dirname(GUION), 'identidad.json');
    const id = leerIdentidad(archivo);
    const { cruces, revisados } = revisarCodigo(join(dirname(archivo), id.codigo.raiz), id);
    assert.deepEqual(cruces, []);
    assert.ok(revisados > 50);
  });

  test('una incompleta no da «todo bien»', () => {
    const archivo = join(temporal, 'mala.json');
    writeFileSync(archivo, JSON.stringify({ ...UNO, whatsapp: [], google_ads: undefined }));
    assert.throws(() => leerIdentidad(archivo), /google_ads.*whatsapp/);
  });

  test('comparar: dos negocios no comparten teléfono, puerto ni base', () => {
    const dos = { ...vacia, negocio: 'Negocio Dos', dominio: 'dos.example', whatsapp: ['5491130000001'], telefonos: [], servidor: { puerto: 4001, base: 'dos' } };
    assert.deepEqual(repetidos([UNO, dos]).map((c) => c.tipo), ['teléfono', 'puerto']);
    assert.deepEqual(repetidos([UNO, { ...dos, whatsapp: [AJENO], servidor: { puerto: 4002, base: 'dos' } }]), []);
  });
});

describe('código', () => {
  test('revisa contenido y saltea pruebas; sin archivos no da «todo bien»', () => {
    mkdirSync(join(temporal, 'src', 'tests'), { recursive: true });
    writeFileSync(join(temporal, 'src', 'a.ts'), `const x = 'https://wa.me/${AJENO}'`);
    writeFileSync(join(temporal, 'src', 'a.test.ts'), `const x = 'https://wa.me/${AJENO}'`);
    writeFileSync(join(temporal, 'src', 'tests', 'b.ts'), `const x = 'https://wa.me/${AJENO}'`);
    const r = revisarCodigo(temporal, { ...UNO, codigo: { carpetas: ['src'] } });
    assert.deepEqual(r.cruces, [{ donde: 'src/a.ts', tipo: 'WhatsApp', valor: AJENO }]);
    mkdirSync(join(temporal, 'vacia'), { recursive: true });
    assert.throws(() => revisarCodigo(temporal, { ...UNO, codigo: { carpetas: ['vacia'] } }), /ningún archivo/);
  });
});

describe('entorno', () => {
  const revisar = (texto) => revisarEntorno(leerEntorno(texto), UNO);
  test('el propio pasa', () => {
    assert.deepEqual(revisar('# x\nURL="https://uno.example"\nexport DB=postgresql://u:clave@localhost:5432/uno?schema=public\nPORT=4001\nGA=G-UNOUNO0001\n'), []);
    assert.deepEqual(revisar("URL='https://uno.example'\nDB=postgresql://u:clave@localhost/uno\nGA="), []);
  });
  test('dominio, base, puerto o medición de otro: los cuatro, sin mostrar la clave', () => {
    const r = revisar('URL=https://dos.example\nDB=postgresql://u:MUYSECRETA@localhost:5432/dos\nPORT=4002\nGA=G-DOSDOS0002');
    assert.deepEqual(r.map((c) => c.donde), ['URL', 'DB', 'PORT', 'GA']);
    assert.ok(!JSON.stringify(r).includes('MUYSECRETA'));
  });
  test('una identidad que no dice qué claves mirar no da «todo bien»', () => assert.throws(() => revisarEntorno(new Map(), { ...UNO, servidor: { puerto: 4001 } }), /qué claves/));
  test('una clave repetida con dos valores no pasa', () => assert.deepEqual(revisar('URL=https://uno.example\nDB=postgresql://u:c@localhost/uno\nGA=G-DOSDOS0002\nGA=G-UNOUNO0001').map((c) => c.donde), ['GA']));
  test('sin dirección o sin base no da «todo bien»', () => assert.deepEqual(revisar('').map((c) => c.donde), ['URL', 'DB']));
});

describe('sitio', () => {
  const enArchivo = () => { const a = join(temporal, 'sitio.json'); writeFileSync(a, JSON.stringify(UNO)); return a; };
  const propio = '<title>Negocio Uno</title><link rel="canonical" href="https://uno.example/"><a href="https://wa.me/5491130000001">x</a>';
  async function con(paginas, tarea) {
    const pedidas = [];
    const servidor = createServer((q, r) => {
      pedidas.push(q.url);
      const p = paginas[q.url];
      if (p?.error) { r.writeHead(p.error); r.end(); return; }
      if (p?.a) { r.writeHead(301, { location: p.a }); r.end(); return; }
      r.writeHead(p === undefined ? 404 : 200, { 'content-type': 'text/html' });
      r.end(p ?? '');
    });
    await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
    try { return await tarea(`http://127.0.0.1:${servidor.address().port}`, pedidas); } finally { servidor.closeAllConnections(); servidor.close(); }
  }
  const revisar = (paginas) => con(paginas, async (url) => (await revisarSitio(url, UNO)).cruces);

  test('un sitio propio pasa: sigue el mapa y los enlaces, y no entra al panel', () => con({
    '/': `${propio}<a href="/contacto">c</a><a href="/panel/x">p</a><script src="/a.js"></script>`, '/contacto': propio, '/servicios': propio, '/a.js': '1',
    '/sitemap.xml': '<loc>https://uno.example/servicios</loc>',
  }, async (url, pedidas) => {
    const r = await revisarSitio(url, UNO);
    assert.deepEqual(r, { cruces: [], falta: false, pendientes: [], paginas: 3, guiones: 1 });
    assert.ok(!pedidas.some((p) => p.startsWith('/panel')));
  }));

  test('encuentra un WhatsApp ajeno en una página interna y otro en el JavaScript', async () => {
    const cruces = await revisar({ '/': `${propio}<a href="/contacto">c</a><script src="/a.js"></script>`, '/contacto': `<a href="https://wa.me/${AJENO}">x</a>`, '/a.js': `x="https://wa.me/${AJENO}"`, '/sitemap.xml': '' });
    assert.deepEqual(cruces.map((c) => c.donde), ['/contacto', '/a.js']);
  });

  test('el dominio que muestra otro negocio, una redirección a otro dominio y una canónica ajena', async () => {
    assert.deepEqual((await revisar({ '/': '<title>Negocio Dos</title>', '/sitemap.xml': '' })).map((c) => c.tipo), ['Negocio']);
    assert.deepEqual((await revisar({ '/': `${propio}<a href="/x">x</a>`, '/x': { a: 'https://dos.example/x' }, '/sitemap.xml': '' })).map((c) => c.valor), ['dos.example']);
    assert.deepEqual((await revisar({ '/': propio.replace('uno.example/', 'dos.example/'), '/sitemap.xml': '' })).map((c) => c.tipo), ['Dirección canónica']);
  });

  test('sin ningún WhatsApp propio avisa que falta, aparte de los cruces', () => con({ '/': '<title>Negocio Uno</title>', '/sitemap.xml': '' }, async (url) => {
    assert.deepEqual(await revisarSitio(url, UNO), { cruces: [], falta: true, pendientes: [], paginas: 1, guiones: 0 });
    assert.equal(await principal(['sitio', url, '--identidad', enArchivo()]), 3);
  }));

  test('un error en una página no tapa un cruce ni deja decir «todo bien»', async () => {
    const con500 = { '/': `${propio}<a href="/rota">x</a><a href="/z">x</a>`, '/rota': { error: 500 }, '/z': propio, '/sitemap.xml': '' };
    await con(con500, async (url) => {
      const r = await revisarSitio(url, UNO);
      assert.deepEqual([r.cruces, r.pendientes], [[], ['/rota devolvió 500']]);
      assert.equal(await principal(['sitio', url, '--identidad', enArchivo()]), 2);
    });
    await con({ ...con500, '/z': `https://wa.me/${AJENO}` }, async (url) => assert.equal(await principal(['sitio', url, '--identidad', enArchivo()]), 1));
  });

  test('una página que ya no está no molesta; la portada y el mapa tienen que estar', async () => {
    const pendientes = (paginas) => con(paginas, async (url) => (await revisarSitio(url, UNO)).pendientes);
    assert.deepEqual(await pendientes({ '/': `${propio}<a href="/vieja">x</a>`, '/sitemap.xml': '' }), []);
    assert.deepEqual(await pendientes({ '/': propio }), ['/sitemap.xml devolvió 404']);
    assert.deepEqual(await pendientes({ '/sitemap.xml': '' }), ['/ devolvió 404']);
  });

  test('si quedan páginas afuera del tope, lo dice', () => con({ '/': `${propio}<a href="/a">x</a><a href="/b">x</a>`, '/a': propio, '/b': propio, '/sitemap.xml': '' }, async (url) => {
    assert.match((await revisarSitio(url, UNO, { paginas: 2 })).pendientes.join(), /más de 2 páginas/);
    assert.deepEqual((await revisarSitio(url, UNO)).pendientes, []);
  }));

  test('un enlace o un dato estructurado que manda a otro dominio, salvo los declarados', async () => {
    const ver = (extra, id = UNO) => con({ '/': propio + extra, '/sitemap.xml': '' }, async (url) => (await revisarSitio(url, id)).cruces.map((c) => c.valor));
    assert.deepEqual(await ver('<a class="b" href="https://dos.example/contacto">x</a>'), ['dos.example']);
    assert.deepEqual(await ver('<form action="https://dos.example/enviar"></form>'), ['dos.example']);
    assert.deepEqual(await ver('<script type="application/ld+json">{"@context":"https:\\/\\/schema.org","url":"https:\\/\\/dos.example"}</script>'), ['dos.example']);
    assert.deepEqual(await ver('<a href="https://tramites.example/x">x</a><a href="https://www.uno.example/">x</a>', { ...UNO, externos: ['tramites.example'] }), []);
    // Un dominio que solo termina parecido no es el propio.
    assert.deepEqual(await ver('<a href="https://otrouno.example/">x</a>'), ['otrouno.example']);
  });

  test('una redirección al WhatsApp propio está bien; al de otro, no', async () => {
    const ir = (numero) => revisar({ '/': `${propio}<a href="/wa">x</a>`, '/wa': { a: `https://wa.me/${numero}` }, '/sitemap.xml': '' });
    assert.deepEqual(await ir('5491130000001'), []);
    assert.deepEqual((await ir(AJENO)).map((c) => c.valor), [AJENO]);
  });
});

describe('rutas', () => {
  const portada = { estado: 200, destino: null, texto: '<h1>Negocio Uno</h1>' };
  const salto = (destino) => ({ estado: 301, destino, texto: '' });
  const cortado = () => { throw Object.assign(new Error('corte'), { code: 'ECONNRESET' }); };
  /** Contesta como el servidor bien configurado, salvo lo que se cambie en `otra` (por esquema y nombre). */
  const red = (otra = {}) => {
    let pedidos = 0;
    return async ({ seguro, nombre }) => {
      pedidos += 1;
      const clave = `${seguro ? 'https' : 'http'}://${nombre}`;
      const r = otra[clave] ?? (nombre === 'nombre-desconocido.invalid' ? cortado : clave === 'https://uno.example' ? portada : salto('https://uno.example/'));
      return typeof r === 'function' ? r(pedidos) : r;
    };
  };
  const revisar = (otra, veces = 1) => revisarRutas(UNO, { veces, pedir: red(otra) });

  test('todo en su lugar pasa', async () => assert.deepEqual(await revisar({}, 3), { cruces: [], pendientes: [] }));
  test('el dominio que muestra otro negocio, aunque sea una sola vez de varias', async () => {
    let vez = 0;
    const r = await revisar({ 'https://uno.example': () => { vez += 1; return vez === 4 ? { ...portada, texto: '<h1>Negocio Dos</h1>' } : portada; } }, 5);
    assert.deepEqual(r.cruces, [{ donde: 'https://uno.example/', tipo: 'Ruta', valor: 'no muestra «Negocio Uno»' }]);
  });
  test('www que manda a otro dominio, o que no redirige', async () => {
    assert.deepEqual((await revisar({ 'https://www.uno.example': salto('https://dos.example/') })).cruces.map((c) => c.valor), ['manda a https://dos.example']);
    assert.deepEqual((await revisar({ 'http://www.uno.example': portada })).cruces.map((c) => c.valor), ['no redirige a https://uno.example/']);
  });
  test('un certificado de otro nombre es un cruce', async () => {
    const r = await revisar({ 'https://uno.example': () => { throw Object.assign(new Error('x'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' }); } });
    assert.deepEqual(r.cruces.map((c) => c.valor), ['el certificado es de otro nombre']);
    // Una sola vez entre varias: un reintento que sale bien no lo tapa.
    let vez = 0;
    const suelto = await revisar({ 'https://uno.example': () => { vez += 1; if (vez === 1) throw Object.assign(new Error('x'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' }); return portada; } }, 5);
    assert.deepEqual(suelto.cruces.map((c) => c.valor), ['el certificado es de otro nombre']);
  });
  test('un nombre desconocido que muestra un sitio es un cruce; un 404 no', async () => {
    assert.equal((await revisar({ 'https://nombre-desconocido.invalid': portada })).cruces.length, 1);
    assert.equal((await revisar({ 'http://nombre-desconocido.invalid': { estado: 404, destino: null, texto: '' } })).cruces.length, 0);
  });
  test('si no responde o da error no dice «todo bien», y un corte suelto se reintenta', async () => {
    assert.deepEqual((await revisar({ 'http://uno.example': cortado })).pendientes, ['http://uno.example/ no respondió (ECONNRESET)']);
    assert.deepEqual((await revisar({ 'https://uno.example': { ...portada, estado: 502 } })).pendientes, ['https://uno.example/ devolvió 502']);
    let vez = 0;
    assert.deepEqual(await revisar({ 'https://uno.example': () => { vez += 1; return vez === 1 ? cortado() : portada; } }), { cruces: [], pendientes: [] });
  });
  test('pedirRuta manda el nombre pedido en Host y no sigue redirecciones', async () => {
    const servidor = createServer((q, r) => { r.writeHead(301, { location: `https://${q.headers.host}/` }); r.end(); });
    await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
    try {
      const r = await pedirRuta({ seguro: false, nombre: 'uno.example', conectar: '127.0.0.1', puerto: servidor.address().port });
      assert.deepEqual(r, { estado: 301, destino: 'https://uno.example/', texto: '' });
    } finally { servidor.closeAllConnections(); servidor.close(); }
  });
});

describe('códigos de salida', () => {
  const correr = (...a) => new Promise((ok) => execFile(process.execPath, [GUION, ...a], (e, salida, errores) => ok({ codigo: e?.code ?? 0, texto: salida + errores })));
  const archivo = join(temporal, 'uno.json');
  writeFileSync(archivo, JSON.stringify(UNO));
  test('0 propio, 1 cruce, 2 no se pudo', async () => {
    writeFileSync(join(temporal, 'bien.env'), 'URL=https://uno.example\nDB=postgresql://u:c@localhost/uno');
    writeFileSync(join(temporal, 'mal.env'), 'URL=https://dos.example\nDB=postgresql://u:c@localhost/uno');
    const [bien, mal, falta, uso, caido] = await Promise.all([
      correr('entorno', join(temporal, 'bien.env'), '--identidad', archivo), correr('entorno', join(temporal, 'mal.env'), '--identidad', archivo),
      correr('entorno', join(temporal, 'no-existe.env'), '--identidad', archivo), correr('--identidad', archivo), correr('sitio', 'http://127.0.0.1:1', '--identidad', archivo),
    ]);
    assert.deepEqual([bien.codigo, mal.codigo, falta.codigo, uso.codigo, caido.codigo], [0, 1, 2, 2, 2]);
    const conAjeno = join(temporal, 'ajeno'); mkdirSync(conAjeno, { recursive: true }); writeFileSync(join(conAjeno, 'a.ts'), `https://wa.me/${AJENO}`);
    const otra = join(temporal, 'otra.json'); writeFileSync(otra, JSON.stringify({ ...UNO, codigo: { raiz: '.', carpetas: ['ajeno'] } }));
    process.env.IDENTIDAD_OCULTAR = '1';
    const tapado = await correr('codigo', '--identidad', otra);
    delete process.env.IDENTIDAD_OCULTAR;
    assert.ok(tapado.codigo === 1 && !tapado.texto.includes(AJENO));
    assert.match(mal.texto, /CRUCE {2}Entorno: no es https:\/\/uno\.example — en URL/);
  });
});
