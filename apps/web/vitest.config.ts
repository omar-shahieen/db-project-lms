import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['apps/web/src/__tests__/**/*.spec.tsx'],
    environment: 'jsdom',
    globals: true,
    setupFiles: [resolve(__dirname, 'src/__tests__/setup.ts')],
  },
  resolve: {
    alias: {
      '@library-lms/shared': resolve(__dirname, '../../libs/shared/src/index.ts'),
    },
  },
});
