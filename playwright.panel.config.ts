import { defineConfig } from '@playwright/test';

// Las pruebas del panel corren contra la compilación de producción, en su propia base y con sus propios archivos:
// la política de seguridad estricta existe solo ahí. El servidor lo prepara tests/e2e/panel/servidor.mjs.
//   npm run test:e2e:panel                                       compila si hace falta, levanta todo y prueba
//   COMPILAR=1 npm run test:e2e:panel                            vuelve a compilar antes
//   BASE_URL=http://localhost:3500 npm run test:e2e:panel        contra una copia que ya está corriendo
const PUERTO = Number(process.env.E2E_PORT ?? 3510);
const baseURL = process.env.BASE_URL ?? `http://localhost:${PUERTO}`;

export const CELULAR = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } as const;
/** La sesión de Jenny que dejan las primeras pruebas para las demás. */
export const SESION = '.playwright/panel/jenny.json';

export default defineConfig({
  testDir: 'tests/e2e',
  // Comparten una base y a una persona: de a una, siempre en el mismo orden.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  outputDir: '.playwright/resultados',
  use: { baseURL, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', trace: 'off', ...CELULAR },
  projects: [
    { name: 'panel-entrar', testMatch: /panel-0-.*\.spec\.ts/ },
    { name: 'panel', testMatch: /panel-[1-9]-.*\.spec\.ts/, dependencies: ['panel-entrar'], use: { storageState: SESION } },
  ],
  ...(process.env.BASE_URL ? {} : {
    webServer: { command: 'node tests/e2e/panel/servidor.mjs', url: `${baseURL}/api/salud/`, timeout: 240_000, reuseExistingServer: false, stdout: 'ignore' as const, stderr: 'pipe' as const, env: { E2E_PORT: String(PUERTO) } },
  }),
});
