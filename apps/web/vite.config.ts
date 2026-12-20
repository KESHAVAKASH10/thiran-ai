import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    watch: {
      ignored: [
        '**/public/wasm/**',
        '**/public/models/**',
        '**/public/vendor/**',
        '**/dist/**',
        '**/test-results/**',
        '**/*.tsbuildinfo',
      ],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@thiran/contracts': path.resolve(__dirname, '../../packages/contracts/src/index.ts'),
      '@thiran/monofusion': path.resolve(__dirname, '../../packages/monofusion/src/index.ts'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            normalized.includes('/node_modules/@mediapipe/') ||
            normalized.includes('/packages/monofusion/')
          ) {
            return 'monofusion-engine';
          }
          if (
            normalized.includes('/node_modules/three/') ||
            normalized.includes('/node_modules/@react-three/')
          ) {
            return 'three-viewer';
          }
          if (
            normalized.includes('/node_modules/react-router') ||
            normalized.includes('/node_modules/i18next') ||
            normalized.includes('/node_modules/react-i18next')
          ) {
            return 'vendor-app';
          }
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
