/**
 * src/codecs/avif.ts
 * ─────────────────────────────────────────────────────────────────
 * AVIF Encoder and Decoder using @jsquash/avif.
 * ─────────────────────────────────────────────────────────────────
 */
import { encode as encodeAvif, decode as decodeAvif } from "@jsquash/avif";

export interface AvifEncodeOptions {
  quality?: number;
  lossless?: boolean;
  speed?: number;
  subsample?: number;
  denoiseLevel?: number;
  sharpness?: number;
  tune?: string;
  enableSharpYUV?: boolean;
  bitDepth?: number;
  qualityAlpha?: number;
}

export async function encodeAvifImage(
  imageData: ImageData,
  options: AvifEncodeOptions = {}
): Promise<{ resultBuffer: ArrayBuffer; mimeType: string }> {
  const isLossless = Boolean(options.lossless);
  const quality = isLossless ? 100 : Math.max(1, Math.min(100, options.quality ?? 75));

  const avifOpts: Record<string, any> = {
    quality,
    lossless: isLossless,
    speed: Number(options.speed ?? 6),
    subsample: Number(options.subsample ?? 1),
    denoiseLevel: Number(options.denoiseLevel ?? 0),
    sharpness: Number(options.sharpness ?? 0),
    tune: String(options.tune || "auto"),
    enableSharpYUV: Boolean(options.enableSharpYUV),
    bitDepth: Number(options.bitDepth ?? 8),
  };

  if (!isLossless && options.qualityAlpha !== undefined && options.qualityAlpha !== -1) {
    avifOpts.qualityAlpha = Number(options.qualityAlpha);
  }

  const resultBuffer = await encodeAvif(imageData, avifOpts);
  return { resultBuffer, mimeType: "image/avif" };
}

export async function decodeAvifBuffer(buffer: ArrayBuffer): Promise<ImageData> {
  return await decodeAvif(buffer);
}
