import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  test: {
    include: ['apps/api/test/db-rules.spec.ts'],
    environment: 'node',
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
  resolve: {
    alias: {
      '@library-lms/shared': resolve(__dirname, '../../libs/shared/src/index.ts'),
    },
  },
});
