import { signal } from "@preact/signals";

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

export interface CropCamera {
  zoom: number;
  tx: number;
  ty: number;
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
  fontSize: number; // Relative to 1000px reference width (scales identically in preview & export)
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
  scale: number; // 5 to 80 (% of crop width)
  opacity: number; // 0 to 100
  rotation: number; // -180 to 180 degrees
}

export interface WatermarkLayoutConfig {
  position: AnchorPosition;
  paddingX: number; // Relative to 1000px reference width
  paddingY: number; // Relative to 1000px reference width
  isTiled: boolean;
  tileSpacing: number; // Relative to 1000px reference width
}

// ── Default State Values ──────────────────────────────────────────

export const DEFAULT_CROP_RECT: NormalizedRect = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

export const DEFAULT_CROP_CAMERA: CropCamera = {
  zoom: 1,
  tx: 0,
  ty: 0,
};

export const DEFAULT_TEXT_CONFIG: WatermarkTextConfig = {
  text: "",
  fontFamily: "'DM Sans Variable', 'DM Sans', system-ui, sans-serif",
  fontSize: 36,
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
  paddingX: 28,
  paddingY: 28,
  isTiled: false,
  tileSpacing: 110,
};

// ── Signals ───────────────────────────────────────────────────────

export const activeCropTab = signal<CropTab>("crop");

export const cropRect = signal<NormalizedRect>({ ...DEFAULT_CROP_RECT });
export const cropCamera = signal<CropCamera>({ ...DEFAULT_CROP_CAMERA });
export const selectedAspectRatio = signal<AspectRatioPreset>("free");
export const rotationAngle = signal<number>(0);
export const fineRotationAngle = signal<number>(0);
export const flipH = signal<boolean>(false);
export const flipV = signal<boolean>(false);

// Watermark Signals
export const watermarkMode = signal<WatermarkMode>("text");
export const watermarkText = signal<WatermarkTextConfig>({ ...DEFAULT_TEXT_CONFIG });
export const watermarkLogo = signal<WatermarkLogoConfig>({ ...DEFAULT_LOGO_CONFIG });
export const watermarkLayout = signal<WatermarkLayoutConfig>({ ...DEFAULT_LAYOUT_CONFIG });

// Processing
export const isProcessingCrop = signal<boolean>(false);

// ── Store Actions ─────────────────────────────────────────────────

export function setActiveCropTab(tab: CropTab) {
  activeCropTab.value = tab;
}

export function setAspectRatio(preset: AspectRatioPreset) {
  selectedAspectRatio.value = preset;
}

export function setCropRect(rect: NormalizedRect) {
  cropRect.value = { ...rect };
}

export function setCropCamera(camera: CropCamera) {
  cropCamera.value = { ...camera };
}

export function resetCropCamera() {
  cropCamera.value = { ...DEFAULT_CROP_CAMERA };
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
  const prevUrl = watermarkLogo.value.dataUrl;
  const url = URL.createObjectURL(file);
  watermarkLogo.value = {
    ...watermarkLogo.value,
    file,
    dataUrl: url,
    name: file.name,
  };
  if (prevUrl) {
    URL.revokeObjectURL(prevUrl);
  }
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
  cropCamera.value = { ...DEFAULT_CROP_CAMERA };
  selectedAspectRatio.value = "free";
  rotationAngle.value = 0;
  fineRotationAngle.value = 0;
  flipH.value = false;
  flipV.value = false;
}
