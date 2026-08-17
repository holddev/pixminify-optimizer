/**
 * src/codecs/webp.ts
 * ─────────────────────────────────────────────────────────────────
 * WebP Encoder and Decoder using @jsquash/webp.
 * ─────────────────────────────────────────────────────────────────
 */
import { encode as encodeWebp, decode as decodeWebp } from "@jsquash/webp";

export interface WebpEncodeOptions {
  quality?: number;
  lossless?: boolean | number;
  method?: number;
  filter_strength?: number;
  use_sharp_yuv?: boolean | number;
  exact?: boolean | number;
  alpha_quality?: number;
  near_lossless?: number;
  target_size?: number;
  image_hint?: number;
}

export async function encodeWebpImage(
  imageData: ImageData,
  options: WebpEncodeOptions = {}
): Promise<{ resultBuffer: ArrayBuffer; mimeType: string }> {
  const isLossless = Number(options.lossless) === 1 || options.lossless === true;
  const quality = isLossless ? 100 : Math.max(1, Math.min(100, options.quality ?? 75));

  const webpOpts: Record<string, any> = {
    quality,
    lossless: isLossless ? 1 : 0,
    method: Number(options.method ?? 4),
    filter_strength: Number(options.filter_strength ?? 60),
    use_sharp_yuv: options.use_sharp_yuv ? 1 : 0,
    exact: options.exact ? 1 : 0,
    alpha_quality: Number(options.alpha_quality ?? 100),
    near_lossless: Number(options.near_lossless ?? 100),
  };

  if (!isLossless && options.target_size && Number(options.target_size) > 0) {
    webpOpts.target_size = Number(options.target_size) * 1024;
  }

  if (isLossless) {
    webpOpts.image_hint = Number(options.image_hint ?? 0);
  }

  const resultBuffer = await encodeWebp(imageData, webpOpts);
  return { resultBuffer, mimeType: "image/webp" };
}

export async function decodeWebpBuffer(buffer: ArrayBuffer): Promise<ImageData> {
  return await decodeWebp(buffer);
}
