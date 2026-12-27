import { defineConfig } from 'astro/config';

// El showroom se publica como archivos sueltos y se ve dentro de un visor: las direcciones llevan
// extensión .html y ninguna carpeta puede empezar con "_".
const extensionHtmlEnDesarrollo = {
  name: 'jenny:html-en-desarrollo',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const [ruta, consulta] = (req.url ?? '').split('?');
      if (ruta.endsWith('.html')) req.url = ruta.replace(/(\/index)?\.html$/, '') + (consulta ? `?${consulta}` : '') || '/';
      next();
    });
  },
};

export default defineConfig({
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'preserve', inlineStylesheets: 'never', assets: 'recursos' },
  devToolbar: { enabled: false },
  vite: {
    // El contenido común vive en la carpeta de al lado.
    server: { fs: { allow: ['..'] } },
    resolve: { alias: { '@base': new URL('./src/base', import.meta.url).pathname, '@contenido': new URL('../contenido', import.meta.url).pathname } },
    plugins: [extensionHtmlEnDesarrollo],
    build: {
      assetsInlineLimit: 0,
      rollupOptions: {
        output: {
          assetFileNames: (recurso) => {
            const nombre = (recurso.names?.[0] ?? 'archivo').split('/').pop().replace(/\.[^.]+$/, '').replace(/@_@astro$/, '').replace(/^[_.\[]+|[_.\]]+$/g, '') || 'archivo';
            return `recursos/${nombre}.[hash][extname]`;
          },
        },
      },
    },
  },
});
