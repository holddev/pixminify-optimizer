export type OutputFormat = "original" | "webp" | "avif" | "jpg" | "png" | "oxipng";

export interface JpegFormatOptions {
  quality: number;
  progressive: boolean;
  chroma_subsample: number;
  color_space: number;
  quant_table: number;
  trellis_multipass: boolean;
  baseline: boolean;
  separate_chroma_quality: boolean;
  chroma_quality: number;
}

export interface WebpFormatOptions {
  quality: number;
  lossless: boolean;
  method: number;
  near_lossless: number;
  filter_strength: number;
  target_size: number;
  use_sharp_yuv: boolean;
  exact: boolean;
  alpha_quality: number;
  image_hint: number;
}

export interface AvifFormatOptions {
  quality: number;
  lossless: boolean;
  speed: number;
  subsample: number;
  denoiseLevel: number;
  sharpness: number;
  tune: "auto" | "ssim" | "psnr";
  enableSharpYUV: boolean;
  qualityAlpha: number;
  bitDepth: number;
}

export interface PngOxipngFormatOptions {
  level: number;
  optimiseAlpha: boolean;
  interlace: boolean;
}

export interface ResizeOptions {
  enabled: boolean;
  width: number;
  height: number;
  maintainAspectRatio: boolean;
  method: "lanczos3" | "catrom" | "mitchell" | "triangle" | "nearest";
  fitMethod: "stretch" | "contain";
}

export interface QuantizeOptions {
  enabled: boolean;
  maxColors: number;
  dither: number;
  zx: number;
}

export interface CompressorSettings {
  format: OutputFormat;
  watermark: string;
  resize: ResizeOptions;
  quantize: QuantizeOptions;
  jpeg: JpegFormatOptions;
  webp: WebpFormatOptions;
  avif: AvifFormatOptions;
  png: PngOxipngFormatOptions;
}

export interface CompressionResultState {
  blobUrl: string;
  originalSize: number;
  compressedSize: number;
  savedPercent: number;
  processTimeMs: number;
  format: OutputFormat;
  quality: number;
  outputWidth?: number;
  outputHeight?: number;
}

export interface ProcessedImageResult extends CompressionResultState {
  id: string;
  file: File;
}
