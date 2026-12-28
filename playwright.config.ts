import { defineConfig, devices } from '@playwright/test';

// El sitio público, compilado como se publica hoy: sin base. El panel tiene las suyas en playwright.panel.config.ts.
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
