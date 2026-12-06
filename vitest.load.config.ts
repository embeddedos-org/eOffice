/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * The load / performance suite, kept separate from vitest.config.ts.
 *
 * These tests assert wall-clock latency (p95 < 500ms). That assertion is only
 * meaningful when the process is not competing with the rest of the suite for
 * CPU: run inside the main 69-file suite the same test fails at 8.6s, 11.6s
 * and 14.6s, while alone it passes at p95 345-381ms. The thresholds here are
 * unchanged from when the file lived in the main suite — the only difference
 * is that it now runs with file parallelism disabled so it measures the
 * server rather than the scheduler.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/*/src/__tests__/integration/load-test.test.ts'],
    // Load tests must not share the machine with each other either.
    fileParallelism: false,
  },
});
