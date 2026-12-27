// Las variables con las que corre el servidor de pruebas. Las usan también las pruebas, para invitar a alguien y
// para mirar la base.
export const BASE_DE_PRUEBA = process.env.E2E_DATABASE_URL ?? 'postgres://jenny:jenny@127.0.0.1:5644/jenny_panel_e2e';
export const CLAVES = {
  DATABASE_URL: BASE_DE_PRUEBA,
  APP_SECRET: 'secreto-solo-para-las-pruebas-del-panel-0000',
  SITE_URL: process.env.BASE_URL ?? `http://localhost:${process.env.E2E_PORT ?? 3510}`,
  UPLOADS_DIR: '.data/e2e-fotos',
  CONTENIDO: '',
  // Su propia compilación, hecha con la base conectada, que es como se publica. La del sitio sin base queda en .next.
  DIST_DIR: '.next-panel',
};
