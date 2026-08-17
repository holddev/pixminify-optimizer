/**
 * src/codecs/jpeg.ts
 * ─────────────────────────────────────────────────────────────────
 * JPEG Encoder and Decoder using @jsquash/jpeg.
 * ─────────────────────────────────────────────────────────────────
 */
import { encode as encodeJpeg, decode as decodeJpeg } from "@jsquash/jpeg";

export interface JpegEncodeOptions {
  quality?: number;
  progressive?: boolean;
  chroma_subsample?: number;
  color_space?: number;
  quant_table?: number;
  trellis_multipass?: boolean;
  baseline?: boolean;
  separate_chroma_quality?: boolean;
  chroma_quality?: number;
}

export async function encodeJpegImage(
  imageData: ImageData,
  options: JpegEncodeOptions = {}
): Promise<{ resultBuffer: ArrayBuffer; mimeType: string }> {
  const quality = Math.max(1, Math.min(100, options.quality ?? 75));

  const jpegOpts: Record<string, any> = {
    quality,
    progressive: options.progressive !== false,
    optimize_coding: true,
    chroma_subsample: Number(options.chroma_subsample ?? 2),
    color_space: Number(options.color_space ?? 3),
    quant_table: Number(options.quant_table ?? 3),
    trellis_multipass: Boolean(options.trellis_multipass),
    baseline: Boolean(options.baseline),
  };

  if (options.separate_chroma_quality) {
    jpegOpts.separate_chroma_quality = true;
    jpegOpts.chroma_quality = Number(options.chroma_quality ?? 75);
  }

  const resultBuffer = await encodeJpeg(imageData, jpegOpts);
  return { resultBuffer, mimeType: "image/jpeg" };
}

export async function decodeJpegBuffer(buffer: ArrayBuffer): Promise<ImageData> {
  return await decodeJpeg(buffer);
}
