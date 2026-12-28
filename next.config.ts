import type { NextConfig } from 'next';
import catalogo from './contenido/fotos/catalogo.json' with { type: 'json' };
import textos from './contenido/textos.json' with { type: 'json' };
import trabajos from './contenido/proyectos.json' with { type: 'json' };

const raiz = import.meta.dirname;
const conBase = !!process.env.DATABASE_URL;

// Direcciones que no existen. Sin este paso, cada una se arma entera y queda guardada: los robots prueban miles. Van todas
// a la misma página de «no está», que es una sola.
//   sin base  al compilar ya se sabe cuáles existen: cualquier otra se descarta
//   con base  Jenny suma trabajos cuando quiere: se descarta lo que no tiene forma de dirección del sitio
const NO_ESTA = '/_/no/esta/';
const una = (claves: string[]) => (conBase ? '[^/]*[^a-z0-9/-][^/]*' : `(?!(?:${claves.join('|')})(?:/|$))[^/]+`);
const inventadas = [
  `/:direccion(${una(textos.servicios.map((s) => s.key))})`,
  `/portfolio/:direccion(${una([...trabajos.proyectos.map((p) => p.slug), ...trabajos.tipos.map((t) => t.id), 'ojos-y-cejas', 'piel', 'labios'])})`,
];

// Páginas públicas: son estáticas, así que no pueden llevar un permiso (nonce) distinto en cada visita.
// Los textos que se editan en el panel se dibujan siempre como texto, nunca como HTML. El panel sí lleva
// una política estricta con nonce: la arma src/proxy.ts.
// Google entra solo si la medición puede estar prendida: con el panel, o con un código ya cargado en el contenido.
const GOOGLE = !conBase && !Object.values(textos.ajustes.medicion ?? {}).some(Boolean) ? '' : 'https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.google.com https://*.google.com.ar https://*.g.doubleclick.net https://www.googleadservices.com';
const politicaPublica = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${GOOGLE}${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${GOOGLE}`,
  "font-src 'self'",
  "media-src 'self'",
  `connect-src 'self' ${GOOGLE}${process.env.NODE_ENV === 'development' ? ' ws:' : ''}`,
  `frame-src 'self' ${GOOGLE && 'https://www.googletagmanager.com https://td.doubleclick.net'}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

// El sitio se compila acá y se publica en su propio servidor (ops/README.md). Un servicio que compile por su cuenta no conoce
// las reglas de abajo y podría dejar a la vista fotos sin permiso: que corte.
if (process.env.NETLIFY || process.env.VERCEL) throw new Error('Este sitio se publica en su propio servidor: ver ops/README.md.');

// Qué copia es esta. Queda fijo al compilar: una variable suelta en el servidor no puede cambiarlo.
//   produccion  la que ven las clientas: solo fotos con los dos permisos
//   prueba      una copia en internet, para mirarla antes: además, las que ya se veían en el sitio anterior, marcadas
//   local       una computadora: todas, marcadas
const { APP_ENV } = process.env;
const DESPLIEGUE = APP_ENV === 'produccion' || APP_ENV === 'prueba' ? APP_ENV : 'local';
const paraServidor = process.env.SALIDA === 'standalone';

// La carga inicial del panel copia las fotos ya preparadas y sus originales. Una vez hecha (CONTENIDO=base) no hacen falta. Un
// original que no se puede usar no viaja nunca.
const paraCargar = conBase && process.env.CONTENIDO !== 'base' ? ['./.fotos/**', ...catalogo.filter((f) => f.autorizacion !== 'no-usar').map((f) => `./contenido/fotos/originales/${f.archivo}`)] : [];

const config: NextConfig = {
  // Las pruebas de punta a punta levantan dos servidores a la vez: cada uno con su carpeta.
  distDir: process.env.DIST_DIR || '.next',
  env: {
    DESPLIEGUE,
    CONTENIDO: process.env.CONTENIDO ?? '',
    COMPILADO_CON_BASE: conBase ? 'si' : '',
    DIRECCION: process.env.SITE_URL ?? '',
  },
  // Las direcciones que ya existen terminan en barra: /portfolio/. Se conservan.
  trailingSlash: true,
  // Para el servidor se empaqueta solo lo que se usa (scripts/empaquetar.mjs).
  ...(paraServidor ? { output: 'standalone' as const } : {}),
  outputFileTracingRoot: raiz,
  outputFileTracingIncludes: paraCargar.length ? { '/api/panel/accion': paraCargar } : {},
  // Los estilos del sitio se leen como texto y van dentro de la página: ver Estilos.tsx.
  turbopack: { root: raiz, rules: { '*.pcss': { type: 'text' } } },
  poweredByHeader: false,
  reactStrictMode: true,
  agentRules: false,
  // Las fotos ya salen optimizadas en AVIF y WebP: no hace falta procesarlas en cada visita.
  images: { unoptimized: true },
  // El sitio y el panel tienen cada uno su documento: una dirección que no es de ninguno usa global-not-found.tsx.
  experimental: {
    agentUpgrade: false, globalNotFound: true, serverActions: { bodySizeLimit: '1mb' },
    // En el servidor la versión publicada es de solo lectura: cada página se arma en su primera visita, con lo que haya en la
    // base, y queda en memoria. Las que se arman al compilar no viajan (scripts/empaquetar.mjs).
    ...(paraServidor ? { isrFlushToDisk: false } : {}),
  },
  async redirects() {
    // El sitio anterior eran archivos sueltos y estas dos direcciones también abrían.
    return [{ source: '/index.html', destination: '/', permanent: true }, { source: '/portfolio/index.html', destination: '/portfolio/', permanent: true }];
  },
  async rewrites() {
    // Después de las páginas fijas y los archivos, antes de las que dependen de una clave.
    return { beforeFiles: [], afterFiles: inventadas.flatMap((source) => [{ source, destination: NO_ESTA }, { source: `${source}/`, destination: NO_ESTA }]), fallback: [] };
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
      { source: '/((?!panel).*)', headers: [{ key: 'Content-Security-Policy', value: politicaPublica }] },
    ];
  },
};

export default config;
