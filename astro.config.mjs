// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import preact from '@astrojs/preact';
import squooshVitePlugin from '@squoosh-kit/vite-plugin';
import path from 'node:path';

const squooshKitRoot = path.resolve('node_modules/@squoosh-kit');

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [
      tailwindcss(),
      squooshVitePlugin(squooshKitRoot),
    ],
    server: {
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
      fs: {
        allow: ['.', squooshKitRoot],
      },
    },
    worker: {
      format: 'es',
    },
    optimizeDeps: {
      exclude: ['@squoosh-kit/imagequant'],
    },
  },
  integrations: [preact()],
});