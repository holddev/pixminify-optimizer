import { signal, computed } from "@preact/signals";

export type CropTab = "crop" | "watermark";

export type AspectRatioPreset =
  | "free"
  | "1:1"
  | "9:16"
  | "16:9"
  | "4:5"
  | "4:3"
  | "3:2"
  | "2:3"
  | "21:9";

export interface NormalizedRect {
  x: number; // 0 to 1
  y: number; // 0 to 1
  width: number; // 0 to 1
  height: number; // 0 to 1
}

export type WatermarkMode = "text" | "logo";

export type AnchorPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface WatermarkTextConfig {
  text: string;
  fontFamily: string;
  fontSize: number; // in px at native resolution base (scaled proportionally)
  color: string;
  opacity: number; // 0 to 100
  hasShadow: boolean;
  hasOutline: boolean;
  rotation: number; // -180 to 180 degrees
}

export interface WatermarkLogoConfig {
  file: File | null;
  dataUrl: string | null;
  name: string;
  scale: number; // 5 to 100 (% of image width)
  opacity: number; // 0 to 100
  rotation: number; // -180 to 180 degrees
}

export interface WatermarkLayoutConfig {
  position: AnchorPosition;
  paddingX: number; // px at native image scale
  paddingY: number; // px at native image scale
  isTiled: boolean; // Repeat pattern across image
  tileSpacing: number; // px spacing in tile mode
}

export interface CropState {
  rect: NormalizedRect;
  aspectRatioPreset: AspectRatioPreset;
  rotation: number; // 0, 90, 180, 270 degrees
  fineRotation: number; // -45 to 45 degrees
  flipHorizontal: boolean;
  flipVertical: boolean;
  showRuleOfThirds: boolean;
  showDimMask: boolean;
}

// ── Default State Values ──────────────────────────────────────────

export const DEFAULT_CROP_RECT: NormalizedRect = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

export const DEFAULT_TEXT_CONFIG: WatermarkTextConfig = {
  text: "© PixMinify",
  fontFamily: "Inter, sans-serif",
  fontSize: 32,
  color: "#ffffff",
  opacity: 85,
  hasShadow: true,
  hasOutline: true,
  rotation: 0,
};

export const DEFAULT_LOGO_CONFIG: WatermarkLogoConfig = {
  file: null,
  dataUrl: null,
  name: "",
  scale: 25,
  opacity: 85,
  rotation: 0,
};

export const DEFAULT_LAYOUT_CONFIG: WatermarkLayoutConfig = {
  position: "bottom-right",
  paddingX: 24,
  paddingY: 24,
  isTiled: false,
  tileSpacing: 100,
};

// ── Signals ─────────────────────

export const activeCropTab = signal<CropTab>("crop");

export const cropRect = signal<NormalizedRect>({ ...DEFAULT_CROP_RECT });
export const selectedAspectRatio = signal<AspectRatioPreset>("free");
export const rotationAngle = signal<number>(0);
export const fineRotationAngle = signal<number>(0);
export const flipH = signal<boolean>(false);
export const flipV = signal<boolean>(false);
export const showRuleOfThirds = signal<boolean>(true);
export const showDimMask = signal<boolean>(true);

// Watermark Signals
export const watermarkMode = signal<WatermarkMode>("text");
export const watermarkText = signal<WatermarkTextConfig>({ ...DEFAULT_TEXT_CONFIG });
export const watermarkLogo = signal<WatermarkLogoConfig>({ ...DEFAULT_LOGO_CONFIG });
export const watermarkLayout = signal<WatermarkLayoutConfig>({ ...DEFAULT_LAYOUT_CONFIG });

// Image Natural Dimensions
export const activeImageDimensions = signal<{ width: number; height: number }>({
  width: 1920,
  height: 1080,
});

// Processing & Output
export const isProcessingCrop = signal<boolean>(false);
export const processedResultUrl = signal<string | null>(null);

// ── Store Actions ────────────────

export function setActiveImageDimensions(width: number, height: number) {
  activeImageDimensions.value = { width, height };
}

export function setActiveCropTab(tab: CropTab) {
  activeCropTab.value = tab;
}

export function setAspectRatio(preset: AspectRatioPreset) {
  selectedAspectRatio.value = preset;
}

export function setCropRect(rect: NormalizedRect) {
  cropRect.value = { ...rect };
}

export function rotate90Clockwise() {
  rotationAngle.value = (rotationAngle.value + 90) % 360;
}

export function rotate90CounterClockwise() {
  rotationAngle.value = (rotationAngle.value - 90 + 360) % 360;
}

export function toggleFlipH() {
  flipH.value = !flipH.value;
}

export function toggleFlipV() {
  flipV.value = !flipV.value;
}

export function setFineRotation(angle: number) {
  fineRotationAngle.value = angle;
}

export function setShowRuleOfThirds(show: boolean) {
  showRuleOfThirds.value = show;
}

export function setShowDimMask(show: boolean) {
  showDimMask.value = show;
}

export function setWatermarkMode(mode: WatermarkMode) {
  watermarkMode.value = mode;
}

export function updateWatermarkText(partial: Partial<WatermarkTextConfig>) {
  watermarkText.value = {
    ...watermarkText.value,
    ...partial,
  };
}

export function updateWatermarkLogo(partial: Partial<WatermarkLogoConfig>) {
  watermarkLogo.value = {
    ...watermarkLogo.value,
    ...partial,
  };
}

export function updateWatermarkLayout(partial: Partial<WatermarkLayoutConfig>) {
  watermarkLayout.value = {
    ...watermarkLayout.value,
    ...partial,
  };
}

export function setWatermarkLogoFile(file: File) {
  const url = URL.createObjectURL(file);
  watermarkLogo.value = {
    ...watermarkLogo.value,
    file,
    dataUrl: url,
    name: file.name,
  };
}

export function clearWatermarkLogo() {
  if (watermarkLogo.value.dataUrl) {
    URL.revokeObjectURL(watermarkLogo.value.dataUrl);
  }
  watermarkLogo.value = {
    ...DEFAULT_LOGO_CONFIG,
  };
}

export function resetCropAndTransforms() {
  cropRect.value = { ...DEFAULT_CROP_RECT };
  selectedAspectRatio.value = "free";
  rotationAngle.value = 0;
  fineRotationAngle.value = 0;
  flipH.value = false;
  flipV.value = false;
}
