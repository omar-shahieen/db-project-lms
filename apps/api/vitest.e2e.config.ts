import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  test: {
    include: ['apps/api/test/api-e2e.spec.ts'],
    environment: 'node',
    testTimeout: 25_000,
    hookTimeout: 25_000,
  },
  resolve: {
    alias: {
      '@library-lms/shared': resolve(__dirname, '../../libs/shared/src/index.ts'),
    },
  },
});
