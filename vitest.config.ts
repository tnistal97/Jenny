import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const raiz = import.meta.dirname;

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(raiz, 'src'),
      '@contenido': resolve(raiz, 'contenido'),
      // Fuera de Next, `server-only` corta la importación a propósito: en las pruebas se anula.
      'server-only': resolve(raiz, 'tests/vacio.ts'),
    },
  },
  test: {
    // Las pruebas de integración copian bases y abren conexiones: en Windows, con más archivos a la vez fallan por tiempo.
    maxWorkers: process.platform === 'win32' ? 3 : undefined,
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'], environment: 'node' } },
      {
        extends: true,
        test: {
          name: 'integracion',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'node',
          // Cada archivo recibe una base propia, copiada de una plantilla ya migrada: corren en paralelo.
          globalSetup: ['tests/integration/base.ts'],
          setupFiles: ['tests/integration/preparar.ts'],
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
