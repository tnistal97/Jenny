import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { CELULAR } from './playwright.panel.config';

// El recorrido del ensayo del servidor. Lo corre ops/pruebas/ensayo-servidor.sh en una máquina descartable de GitHub, contra el
// sitio recién instalado, con su nginx y su certificado. Carga datos ficticios: nunca contra el sitio de verdad. Por eso el
// navegador no consulta a internet qué dirección tiene el dominio: es la de esa máquina, y ninguna otra existe.
const IP = process.env.JEN_IP ?? '';
if (process.env.GITHUB_ACTIONS !== 'true' || !/^\d+(\.\d+){3}$/.test(IP)) throw new Error('Este recorrido carga datos ficticios: solo corre dentro de ops/pruebas/ensayo-servidor.sh.');

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: /ensayo\.spec\.ts/,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  outputDir: join(tmpdir(), 'jenny-ensayo'),
  use: {
    baseURL: 'https://jennymakeup.com', locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', trace: 'off', ...CELULAR,
    launchOptions: { args: [`--host-resolver-rules=MAP jennymakeup.com ${IP},MAP * ~NOTFOUND`] },
  },
});
