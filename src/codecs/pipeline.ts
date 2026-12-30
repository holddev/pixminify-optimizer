import type { ResizeOptions } from "./resize";
import type { QuantizeOptions } from "./quantize";
import type { OxipngOptions } from "./png";

export interface PipelineOptions {
  resize?: ResizeOptions;
  quantize?: QuantizeOptions;
  [key: string]: any;
}

export interface PipelineResult {
  resultBuffer: ArrayBuffer;
  mimeType: string;
  width: number;
  height: number;
}

/**
 * Runs the end-to-end compression pipeline for an image.
 * Codecs are dynamically imported on demand to avoid downloading
 * and instantiating large WASM binaries (e.g. AVIF, OxiPNG) upfront.
 */
export async function runPipeline(
  imageData: ImageData,
  format: string,
  quality: number,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  let currentImageData = imageData;

  // Step 1: Preprocessing - Resizing (lazy loaded)
  if (options.resize?.enabled) {
    const { resizeImage } = await import("./resize");
    currentImageData = await resizeImage(currentImageData, options.resize);
  }

  // Step 2: Preprocessing - Palette Quantization (lazy loaded)
  if (options.quantize?.enabled) {
    const { quantizePalette } = await import("./quantize");
    currentImageData = await quantizePalette(currentImageData, options.quantize);
  }

  // Step 3: Encoding (lazy loaded per selected format)
  const normFormat = (format || "webp").toLowerCase();
  const outputWidth = currentImageData.width;
  const outputHeight = currentImageData.height;

  let encoded: { resultBuffer: ArrayBuffer; mimeType: string };

  switch (normFormat) {
    case "jpg":
    case "jpeg": {
      const { encodeJpegImage } = await import("./jpeg");
      encoded = await encodeJpegImage(currentImageData, {
        quality,
        ...options,
      });
      break;
    }

    case "webp": {
      const { encodeWebpImage } = await import("./webp");
      encoded = await encodeWebpImage(currentImageData, {
        quality,
        ...options,
      });
      break;
    }

    case "avif": {
      const { encodeAvifImage } = await import("./avif");
      encoded = await encodeAvifImage(currentImageData, {
        quality,
        ...options,
      });
      break;
    }

    case "oxipng": {
      const { encodeOxipngImage } = await import("./png");
      encoded = await encodeOxipngImage(currentImageData, options as OxipngOptions);
      break;
    }

    case "png": {
      const { encodePngImage } = await import("./png");
      encoded = await encodePngImage(currentImageData);
      break;
    }

    default: {
      const { encodeWebpImage } = await import("./webp");
      encoded = await encodeWebpImage(currentImageData, { quality });
      break;
    }
  }

  return {
    ...encoded,
    width: outputWidth,
    height: outputHeight,
  };
}

