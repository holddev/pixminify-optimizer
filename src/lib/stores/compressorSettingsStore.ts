import { signal } from "@preact/signals";
import type {
  OutputFormat,
  JpegFormatOptions,
  WebpFormatOptions,
  AvifFormatOptions,
  PngOxipngFormatOptions,
  ResizeOptions,
  QuantizeOptions,
  CompressorSettings,
} from "../../types";

export const compressorSettings = signal<CompressorSettings>({
  format: "original",
  watermark: "",
  resize: {
    enabled: false,
    width: 0,
    height: 0,
    maintainAspectRatio: true,
    method: "lanczos3",
    fitMethod: "stretch",
  },
  quantize: {
    enabled: false,
    maxColors: 256,
    dither: 1.0,
    zx: 0,
  },
  jpeg: {
    quality: 75,
    progressive: true,
    chroma_subsample: 2,
    color_space: 3,
    quant_table: 3,
    trellis_multipass: false,
    baseline: false,
    separate_chroma_quality: false,
    chroma_quality: 75,
  },
  webp: {
    quality: 75,
    lossless: false,
    method: 4,
    near_lossless: 100,
    filter_strength: 60,
    target_size: 0,
    use_sharp_yuv: false,
    exact: false,
    alpha_quality: 100,
    image_hint: 0,
  },
  avif: {
    quality: 50,
    lossless: false,
    speed: 6,
    subsample: 1,
    denoiseLevel: 0,
    sharpness: 0,
    tune: "auto",
    enableSharpYUV: false,
    qualityAlpha: -1,
    bitDepth: 8,
  },
  png: {
    level: 2,
    optimiseAlpha: false,
    interlace: false,
  },
});

export function updateOutputFormat(format: OutputFormat) {
  compressorSettings.value = { ...compressorSettings.value, format };
}

export function updateResizeOption<K extends keyof ResizeOptions>(
  key: K,
  value: ResizeOptions[K]
) {
  compressorSettings.value = {
    ...compressorSettings.value,
    resize: { ...compressorSettings.value.resize, [key]: value },
  };
}

export function updateResizeOptions(partial: Partial<ResizeOptions>) {
  compressorSettings.value = {
    ...compressorSettings.value,
    resize: { ...compressorSettings.value.resize, ...partial },
  };
}

export function updateQuantizeOption<K extends keyof QuantizeOptions>(
  key: K,
  value: QuantizeOptions[K]
) {
  compressorSettings.value = {
    ...compressorSettings.value,
    quantize: { ...compressorSettings.value.quantize, [key]: value },
  };
}

export function updateJpegOption<K extends keyof JpegFormatOptions>(
  key: K,
  value: JpegFormatOptions[K]
) {
  compressorSettings.value = {
    ...compressorSettings.value,
    jpeg: { ...compressorSettings.value.jpeg, [key]: value },
  };
}

export function updateWebpOption<K extends keyof WebpFormatOptions>(
  key: K,
  value: WebpFormatOptions[K]
) {
  compressorSettings.value = {
    ...compressorSettings.value,
    webp: { ...compressorSettings.value.webp, [key]: value },
  };
}

export function updateAvifOption<K extends keyof AvifFormatOptions>(
  key: K,
  value: AvifFormatOptions[K]
) {
  compressorSettings.value = {
    ...compressorSettings.value,
    avif: { ...compressorSettings.value.avif, [key]: value },
  };
}

export function updatePngOption<K extends keyof PngOxipngFormatOptions>(
  key: K,
  value: PngOxipngFormatOptions[K]
) {
  compressorSettings.value = {
    ...compressorSettings.value,
    png: { ...compressorSettings.value.png, [key]: value },
  };
}
