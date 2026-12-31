/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@store': path.resolve(__dirname, './src/store'),
      '@services': path.resolve(__dirname, './src/services'),
      '@i18n': path.resolve(__dirname, './src/i18n'),
      '@styles': path.resolve(__dirname, './src/styles'),
      '@workers': path.resolve(__dirname, './src/workers'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.ts'],
    // Exclude Playwright E2E tests — they require a running browser/server
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      'e2e/**',
      '**/*.spec.ts',
      '**/*.e2e.ts',
      // The load test asserts wall-clock latency (p95 < 500ms). Run inside this
      // suite it competes with 68 other test files for CPU and measures the
      // contention rather than the server: it passes 5/5 alone at p95 345-381ms
      // and fails 3/3 here at 8.6s, 11.6s and 14.6s. It is NOT skipped — it runs
      // in its own step via `pnpm test:load` (vitest.load.config.ts), with file
      // parallelism off, and still blocks CI. See the Test job in ci.yml.
      '**/__tests__/integration/load-test.test.ts',
    ],
    include: [
      'src/__tests__/**/*.test.ts',
      'src/__tests__/**/*.test.tsx',
      'packages/core/src/__tests__/**/*.test.ts',
      'packages/server/src/__tests__/**/*.test.ts',
      'tests/unit/**/*.test.ts',
      'tests/unit/**/*.test.tsx',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/**',
        'dist/**',
        'e2e/**',
        '**/*.spec.ts',
        '**/*.d.ts',
        'vite.config.ts',
        'vitest.config.ts',
        'tailwind.config.js',
        'postcss.config.js',
      ],
    },
  },
});
