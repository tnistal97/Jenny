import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next*/**', '.netlify/**', '.fotos/**', 'out/**', '.data/**', '.uploads/**', '.playwright/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**', 'showroom/**', 'docs/**', 'public/**']),
  {
    rules: {
      // Las fotos salen de nuestras propias variantes (scripts/fotos y src/server/fotos): no hay optimizador en tiempo de ejecución.
      '@next/next/no-img-element': 'off',
      // El sitio cambia de página con enlaces comunes: son páginas estáticas y la transición la hace el navegador.
      '@next/next/no-html-link-for-pages': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
]);
