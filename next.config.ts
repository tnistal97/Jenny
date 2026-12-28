import type { NextConfig } from 'next';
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

// Lo que informa Netlify al compilar. Dentro de las funciones esas variables pueden faltar: se dejan fijas.
const { NETLIFY, CONTEXT, URL: DIRECCION_PRINCIPAL, DEPLOY_PRIME_URL, APP_ENV } = process.env;
const enProduccion = CONTEXT ? CONTEXT === 'production' : APP_ENV === 'produccion';

const config: NextConfig = {
  // Las pruebas de punta a punta levantan dos servidores a la vez: cada uno con su carpeta.
  distDir: process.env.DIST_DIR || '.next',
  env: {
    PLATAFORMA: NETLIFY ? 'netlify' : 'propia',
    DESPLIEGUE: enProduccion ? 'produccion' : 'prueba',
    FORMULARIOS: process.env.FORMULARIOS ?? '',
    CONTENIDO: process.env.CONTENIDO ?? '',
    COMPILADO_CON_BASE: process.env.DATABASE_URL ? 'si' : '',
    DIRECCION: (enProduccion ? DIRECCION_PRINCIPAL : DEPLOY_PRIME_URL) ?? '',
  },
  // Las direcciones que ya existen terminan en barra: /portfolio/. Se conservan.
  trailingSlash: true,
  // En un servidor propio (SALIDA=standalone) se empaqueta solo lo que se usa. En Netlify no hace falta.
  ...(process.env.SALIDA === 'standalone' ? { output: 'standalone' as const } : {}),
  outputFileTracingRoot: raiz,
  // La carga inicial del panel copia las fotos ya preparadas. Una vez hecha (CONTENIDO=base) no hacen falta.
  outputFileTracingIncludes: process.env.DATABASE_URL && process.env.CONTENIDO !== 'base' ? { '/api/panel/accion': ['./.fotos/**', './contenido/fotos/originales/**'] } : {},
  // Los estilos del sitio se leen como texto y van dentro de la página: ver Estilos.tsx.
  turbopack: { root: raiz, rules: { '*.pcss': { type: 'text' } } },
  poweredByHeader: false,
  reactStrictMode: true,
  agentRules: false,
  // Las fotos ya salen optimizadas en AVIF y WebP: no hace falta procesarlas en cada visita.
  images: { unoptimized: true },
  // El sitio y el panel tienen cada uno su documento: una dirección que no es de ninguno usa global-not-found.tsx.
  experimental: { agentUpgrade: false, globalNotFound: true, serverActions: { bodySizeLimit: '1mb' } },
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
