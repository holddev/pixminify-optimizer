import { resizeImage, type ResizeOptions } from "./resize";
import { quantizePalette, type QuantizeOptions } from "./quantize";
import { encodeJpegImage } from "./jpeg";
import { encodeWebpImage } from "./webp";
import { encodeAvifImage } from "./avif";
import { encodePngImage, encodeOxipngImage, type OxipngOptions } from "./png";

export interface PipelineOptions {
  resize?: ResizeOptions;
  quantize?: QuantizeOptions;
  [key: string]: any;
}

export interface PipelineResult {
  resultBuffer: ArrayBuffer;
  mimeType: string;
}

/**
 * Runs the end-to-end compression pipeline for an image.
 */
export async function runPipeline(
  imageData: ImageData,
  format: string,
  quality: number,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  let currentImageData = imageData;

  // Step 1: Preprocessing - Resizing
  if (options.resize?.enabled) {
    currentImageData = await resizeImage(currentImageData, options.resize);
  }

  // Step 2: Preprocessing - Palette Quantization
  if (options.quantize?.enabled) {
    currentImageData = await quantizePalette(currentImageData, options.quantize);
  }

  // Step 3: Encoding
  const normFormat = (format || "webp").toLowerCase();

  switch (normFormat) {
    case "jpg":
    case "jpeg":
      return await encodeJpegImage(currentImageData, {
        quality,
        ...options,
      });

    case "webp":
      return await encodeWebpImage(currentImageData, {
        quality,
        ...options,
      });

    case "avif":
      return await encodeAvifImage(currentImageData, {
        quality,
        ...options,
      });

    case "oxipng":
      return await encodeOxipngImage(currentImageData, options as OxipngOptions);

    case "png":
      return await encodePngImage(currentImageData);

    default:
      return await encodeWebpImage(currentImageData, { quality });
  }
}
