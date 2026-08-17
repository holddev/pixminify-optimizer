/**
 * src/codecs/png.ts
 * ─────────────────────────────────────────────────────────────────
 * PNG & OxiPNG Encoders and Decoder using @jsquash/png & @jsquash/oxipng.
 * ─────────────────────────────────────────────────────────────────
 */
import { encode as encodePng, decode as decodePng } from "@jsquash/png";
import { optimise as optimiseOxipng } from "@jsquash/oxipng";

export interface OxipngOptions {
  level?: number;
  interlace?: boolean;
  optimiseAlpha?: boolean;
}

export async function encodePngImage(
  imageData: ImageData
): Promise<{ resultBuffer: ArrayBuffer; mimeType: string }> {
  const resultBuffer = await encodePng(imageData);
  return { resultBuffer, mimeType: "image/png" };
}

export async function encodeOxipngImage(
  imageData: ImageData,
  options: OxipngOptions = {}
): Promise<{ resultBuffer: ArrayBuffer; mimeType: string }> {
  const rawPngBuffer = await encodePng(imageData);
  const oxipngOpts = {
    level: Math.min(6, Math.max(1, Number(options.level ?? 2))),
    interlace: Boolean(options.interlace),
    optimiseAlpha: Boolean(options.optimiseAlpha),
  };
  const resultBuffer = await optimiseOxipng(rawPngBuffer, oxipngOpts);
  return { resultBuffer, mimeType: "image/png" };
}

export async function decodePngBuffer(buffer: ArrayBuffer): Promise<ImageData> {
  return await decodePng(buffer);
}
