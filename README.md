# ⚡ Optimizador PixMinify

Suite local de optimización de imágenes en el navegador con **WebAssembly** e **IA**: comprime en WebP/AVIF/MozJPEG/OxiPNG, elimina fondos con modelos locales, procesa por lotes, recorta con marca de agua y genera paquetes completos de favicons PWA sin subir archivos a ningún servidor.


<div align="center">
  <img src="./.github/assets/studio-preview.webp" alt="Captura del Studio de PixMinify (pixminify.pages.dev)" width="100%" />
</div>

<a href="https://pixminify.pages.dev" target="_blank"><strong>🚀 Live Demo</strong></a>

## Herramientas del Studio

| Módulo | Ruta | Funcionalidades |
| :--- | :--- | :--- |
| **Compresor** | `/studio` | Compresión **WebP, AVIF, MozJPEG, OxiPNG y PNG 8-bit**, redimensionado (`Lanczos3`, `Catmull-Rom`, `Mitchell`, `Bilineal`), cuantización de paleta (`ImageQuant`) y comparador split/zoom en vivo. |
| **Quitar Fondo IA** | `/studio/remove-bg` | Tres modos no destructivos sobre la misma máscara alfa: **Color** (varita mágica, gotero, pinceles con Undo/Redo), **Auto IA** (**BiRefNet lite** en WebGPU fp16 e **ISNet** en WASM) y **Objeto** (**SlimSAM-77** por puntos con preview en hover y refinado de bordes/pelo). |
| **Proceso por Lotes** | `/studio/batch` | Cola virtualizada para cientos de imágenes, pool concurrente de Web Workers, vista en 1 o 2 columnas, renombrado masivo y descarga `.zip` en streaming. |
| **Recorte & Marca** | `/studio/crop` | Presets de proporción (`1:1`, `16:9`, `9:16`, `4:5`, `4:3`, `3:2`, `2:3`, `21:9`), giro 90° / ángulo fino / volteo, auto-zoom al soltar y marcas de agua de texto o logo (anclaje 3×3 o mosaico) WYSIWYG. |
| **Paquete de Favicons** | `/studio/favicons` | Codificador `.ico` multi-resolución (`16/32/48`), PNGs (`16px` a `512px` + Apple Touch `180px`), `site.webmanifest`, simuladores en vivo (Navegador, Google SERP y Móvil/PWA) y snippets para HTML/Vite, Astro y Next.js. |

## Tecnologías

[![Astro](https://img.shields.io/badge/Astro-BC52EE?style=for-the-badge&logo=astro&logoColor=white)](https://astro.build)
[![Preact](https://img.shields.io/badge/Preact-673AB8?style=for-the-badge&logo=preact&logoColor=white)](https://preactjs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![WebAssembly](https://img.shields.io/badge/WebAssembly-654FF0?style=for-the-badge&logo=webassembly&logoColor=white)](https://webassembly.org)
[![ONNX](https://img.shields.io/badge/ONNX_Runtime-005CED?style=for-the-badge&logo=onnx&logoColor=white)](https://onnxruntime.ai)
[![Hugging Face](https://img.shields.io/badge/Transformers.js-FFD21E?style=for-the-badge&logo=huggingface&logoColor=black)](https://huggingface.co/docs/transformers.js)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev)
[![pnpm](https://img.shields.io/badge/pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white)](https://pnpm.io)


## Desarrollo local

Requiere **Node.js >= 22.12.0** y **pnpm**.

```bash
git clone git@github.com:holddev/pixminify-optimizer.git
cd pixminify-optimizer
pnpm install
pnpm dev
```

Comandos principales:

```bash
pnpm dev       # Servidor de desarrollo en http://localhost:4321
pnpm build     # Build estático en dist/
pnpm preview   # Previsualización del build de producción
```
