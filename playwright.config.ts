import { defineConfig, devices } from '@playwright/test';

// El sitio público con el contenido del repositorio, sin base y con todas las fotos: así se prueban todas las piezas. Como sale
// publicado, sin fotos, se prueba en ops/pruebas y en el ensayo del servidor. El panel tiene las suyas en playwright.panel.config.ts.
const SITIO = 'http://localhost:3410';
const celular = { ...devices['iPhone 14'], defaultBrowserType: 'chromium' as const, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires' };
const escritorio = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires' };

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: /sitio.*\.spec\.ts/,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  reporter: [['list']],
  use: { trace: 'off', screenshot: 'only-on-failure' },
  projects: [
    { name: 'celular', testMatch: /sitio.*\.spec\.ts/, use: { ...celular, baseURL: SITIO } },
    { name: 'escritorio', testMatch: /sitio.*\.spec\.ts/, use: { ...escritorio, baseURL: SITIO } },
  ],
  webServer: { command: 'npx next start --port 3410', url: `${SITIO}/`, reuseExistingServer: true, timeout: 40_000 },
});
