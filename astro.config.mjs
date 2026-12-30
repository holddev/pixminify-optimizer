// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import preact from '@astrojs/preact';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

// pnpm hoists imgly's onnxruntime-web (1.21) to the root node_modules, while
// @huggingface/transformers requires its own 1.31 build. Resolve the ORT
// imports made *by transformers* from its real package location so both
// engines can coexist with the exact versions they expect.
const resolveTransformersOnnx = (() => {
  let resolved = null;

  return (source, importer) => {
    if (!importer || !importer.includes('@huggingface/transformers')) return null;
    if (source !== 'onnxruntime-web/webgpu' && source !== 'onnxruntime-common') return null;

    try {
      if (!resolved) {
        const entry = fs.realpathSync(
          path.resolve('node_modules/@huggingface/transformers/dist/transformers.web.js'),
        );
        const hfRequire = createRequire(entry);
        const ortEntry = hfRequire.resolve('onnxruntime-web/webgpu');
        const ortRequire = createRequire(ortEntry);
        const ortDist = path.dirname(ortEntry);
        const commonEntry = ortRequire.resolve('onnxruntime-common');

        resolved = {
          webgpu: path.join(ortDist, 'ort.webgpu.bundle.min.mjs'),
          common: path.join(path.dirname(path.dirname(commonEntry)), 'esm', 'index.js'),
        };
      }

      const target =
        source === 'onnxruntime-web/webgpu' ? resolved.webgpu : resolved.common;
      return fs.existsSync(target) ? target : null;
    } catch (err) {
      console.warn('[transformers-onnx-resolver]', err);
      return null;
    }
  };
})();

function transformersOnnxResolver() {
  return {
    name: 'transformers-onnx-resolver',
    enforce: 'pre',
    resolveId(source, importer) {
      return resolveTransformersOnnx(source, importer);
    },
  };
}

// Both @imgly/background-removal (staticimgly.com) and @huggingface/transformers
// (jsDelivr) fetch their ONNX Runtime WASM binaries from CDN at runtime.
// Prevent Vite/Rolldown from emitting the unused ~25+ MB fallback WASM assets
// into dist/_astro/, which would exceed Cloudflare Pages' 25 MiB per-file limit.
function excludeUnusedOrtWasm() {
  return {
    name: 'exclude-unused-ort-wasm',
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (/ort-wasm-simd-threaded\..+\.wasm$/.test(fileName)) {
          delete bundle[fileName];
        }
      }
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site: 'https://pixminify.pages.dev',
  vite: {
    plugins: [
      transformersOnnxResolver(),
      excludeUnusedOrtWasm(),
      tailwindcss(),
    ],
    resolve: {
      conditions: [
        'module',
        'browser',
        'development|production',
      ],
    },
    server: {
      allowedHosts: ['.trycloudflare.com'],
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
    },
    worker: {
      format: 'es',
      plugins: () => [
        transformersOnnxResolver(),
        excludeUnusedOrtWasm(),
      ],
    },
    optimizeDeps: {
      exclude: [
        '@squoosh-kit/imagequant',
        '@imgly/background-removal',
        '@huggingface/transformers',
        'onnxruntime-web',
      ],
    },
  },
  integrations: [preact()],
});
