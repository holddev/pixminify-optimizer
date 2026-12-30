import type { AspectRatioPreset, NormalizedRect } from "../lib/stores/cropWatermarkStore";

export const ASPECT_RATIOS: Record<AspectRatioPreset, number | null> = {
  free: null,
  "1:1": 1,
  "9:16": 9 / 16,
  "16:9": 16 / 9,
  "4:5": 4 / 5,
  "4:3": 4 / 3,
  "3:2": 3 / 2,
  "2:3": 2 / 3,
  "21:9": 21 / 9,
};

export const WATERMARK_REFERENCE_WIDTH = 1000;
export const TILED_OPACITY_FACTOR = 0.45;
export const DEFAULT_TILED_TEXT_ROTATION = -30;
export const DEFAULT_TILED_LOGO_ROTATION = -25;

export const SOCIAL_PRESETS_INFO: Record<
  AspectRatioPreset,
  { label: string; ratioText: string; description: string }
> = {
  free: {
    label: "Libre",
    ratioText: "Personalizado",
    description: "Sin restricción de proporciones",
  },
  "1:1": {
    label: "Cuadrado",
    ratioText: "1:1",
    description: "Instagram Post, Avatar, WhatsApp",
  },
  "9:16": {
    label: "Vertical",
    ratioText: "9:16",
    description: "TikTok, Reels, IG Stories, Shorts",
  },
  "16:9": {
    label: "Panorámico",
    ratioText: "16:9",
    description: "YouTube Vídeo, Miniatura, Twitter",
  },
  "4:5": {
    label: "Retrato",
    ratioText: "4:5",
    description: "Instagram Post Retrato Vertical",
  },
  "4:3": {
    label: "Estándar",
    ratioText: "4:3",
    description: "Fotografía estándar y web clásica",
  },
  "3:2": {
    label: "Cámara",
    ratioText: "3:2",
    description: "Sensor DSLR / Fotografía clásica",
  },
  "2:3": {
    label: "Póster",
    ratioText: "2:3",
    description: "Retrato Vertical Estándar",
  },
  "21:9": {
    label: "Cinemático",
    ratioText: "21:9",
    description: "Cabeceras Ultra-Wide & Banners",
  },
};

/**
 * Computes the largest stage dimensions matching `aspectWidth / aspectHeight`
 * that fit inside the available viewport with a uniform inset padding.
 */
export function computeFittedStageSize(
  viewportWidth: number,
  viewportHeight: number,
  aspectWidth: number,
  aspectHeight: number,
  paddingPx: number = 16
): { width: number; height: number } {
  const availW = Math.max(0, viewportWidth - paddingPx * 2);
  const availH = Math.max(0, viewportHeight - paddingPx * 2);
  if (availW <= 0 || availH <= 0 || aspectWidth <= 0 || aspectHeight <= 0) {
    return { width: 0, height: 0 };
  }

  const scale = Math.min(availW / aspectWidth, availH / aspectHeight);
  return {
    width: Math.max(1, Math.round(aspectWidth * scale)),
    height: Math.max(1, Math.round(aspectHeight * scale)),
  };
}

export const MAX_CROP_ZOOM = 5;
const AUTO_ZOOM_MIN_TRIGGER = 1.25;
const AUTO_ZOOM_TARGET_FILL = 0.72;

/**
 * Computes the target camera `{ zoom, tx, ty }` to center and enlarge a small
 * crop box inside the viewport after pointer release. Returns identity (`1×`)
 * whenever the crop box already fills enough of the viewport.
 */
export function computeAutoZoomCamera(
  rect: NormalizedRect,
  stageWidth: number,
  stageHeight: number,
  viewportWidth: number,
  viewportHeight: number
): { zoom: number; tx: number; ty: number } {
  if (
    stageWidth <= 0 ||
    stageHeight <= 0 ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return { zoom: 1, tx: 0, ty: 0 };
  }

  const cropW = Math.max(1, rect.width * stageWidth);
  const cropH = Math.max(1, rect.height * stageHeight);
  const availW = Math.max(1, viewportWidth - 28);
  const availH = Math.max(1, viewportHeight - 28);

  const idealZoom = Math.min(
    (availW * AUTO_ZOOM_TARGET_FILL) / cropW,
    (availH * AUTO_ZOOM_TARGET_FILL) / cropH
  );

  if (idealZoom < AUTO_ZOOM_MIN_TRIGGER) {
    return { zoom: 1, tx: 0, ty: 0 };
  }

  const zoom = clamp(Number(idealZoom.toFixed(3)), 1, MAX_CROP_ZOOM);
  const cx = (rect.x + rect.width / 2 - 0.5) * stageWidth;
  const cy = (rect.y + rect.height / 2 - 0.5) * stageHeight;

  return {
    zoom,
    tx: Math.round(-cx * zoom),
    ty: Math.round(-cy * zoom),
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Normalizes a rectangle ensuring min dimensions and keeping it within bounds [0, 1].
 */
export function clampNormalizedRect(
  rect: NormalizedRect,
  minSize: number = 0.05
): NormalizedRect {
  const width = clamp(rect.width, minSize, 1);
  const height = clamp(rect.height, minSize, 1);
  const x = clamp(rect.x, 0, 1 - width);
  const y = clamp(rect.y, 0, 1 - height);

  return { x, y, width, height };
}

/**
 * Computes a centered normalized crop box fitting a given target aspect ratio on an image.
 */
export function computeInitialCropBox(
  imageWidth: number,
  imageHeight: number,
  preset: AspectRatioPreset
): NormalizedRect {
  const targetRatio = ASPECT_RATIOS[preset];

  // If free ratio, span entire image
  if (!targetRatio || imageWidth <= 0 || imageHeight <= 0) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }

  const imageAspect = imageWidth / imageHeight;

  let normWidth = 1;
  let normHeight = 1;

  if (targetRatio > imageAspect) {
    // Target is wider than image: constrained by image width
    normWidth = 1;
    normHeight = imageAspect / targetRatio;
  } else {
    // Target is taller than image: constrained by image height
    normHeight = 1;
    normWidth = targetRatio / imageAspect;
  }

  const x = (1 - normWidth) / 2;
  const y = (1 - normHeight) / 2;

  return clampNormalizedRect({ x, y, width: normWidth, height: normHeight });
}

export type HandleDirection =
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w"
  | "move";

/**
 * Calculates updated crop box according to pointer movement (deltaX, deltaY in normalized [0, 1] units)
 */
export function resizeCropBox(
  current: NormalizedRect,
  handle: HandleDirection,
  deltaNormX: number,
  deltaNormY: number,
  aspectRatio: number | null,
  imageAspect: number // imageWidth / imageHeight
): NormalizedRect {
  const left0 = current.x;
  const top0 = current.y;
  const right0 = current.x + current.width;
  const bottom0 = current.y + current.height;
  const minSize = 0.05;

  // 1. Desplazamiento del recuadro completo
  if (handle === "move") {
    const newX = clamp(left0 + deltaNormX, 0, 1 - current.width);
    const newY = clamp(top0 + deltaNormY, 0, 1 - current.height);
    return { x: newX, y: newY, width: current.width, height: current.height };
  }

  // 2. Modo Libre (sin restricción de aspecto)
  if (!aspectRatio || imageAspect <= 0) {
    let x = left0;
    let y = top0;
    let width = current.width;
    let height = current.height;

    if (handle.includes("e")) {
      width = clamp(width + deltaNormX, minSize, 1 - x);
    }
    if (handle.includes("s")) {
      height = clamp(height + deltaNormY, minSize, 1 - y);
    }
    if (handle.includes("w")) {
      const newWidth = clamp(width - deltaNormX, minSize, right0);
      x = right0 - newWidth;
      width = newWidth;
    }
    if (handle.includes("n")) {
      const newHeight = clamp(height - deltaNormY, minSize, bottom0);
      y = bottom0 - newHeight;
      height = newHeight;
    }

    return clampNormalizedRect({ x, y, width, height });
  }

  // 3. Modo con Proporción Bloqueada (Aspect Ratio Fijo)
  // width / height = normRatio
  const normRatio = aspectRatio / imageAspect;

  // ── Esquina Inferior Derecha (se): Ancla fija en Superior Izquierda (left0, top0)
  if (handle === "se") {
    const delta = Math.abs(deltaNormX) > Math.abs(deltaNormY * normRatio)
      ? deltaNormX
      : deltaNormY * normRatio;
    const maxW = Math.min(1 - left0, (1 - top0) * normRatio);
    const w = clamp(current.width + delta, minSize, Math.max(minSize, maxW));
    const h = w / normRatio;
    return clampNormalizedRect({ x: left0, y: top0, width: w, height: h });
  }

  // ── Esquina Inferior Izquierda (sw): Ancla fija en Superior Derecha (right0, top0)
  if (handle === "sw") {
    const delta = Math.abs(deltaNormX) > Math.abs(deltaNormY * normRatio)
      ? -deltaNormX
      : deltaNormY * normRatio;
    const maxW = Math.min(right0, (1 - top0) * normRatio);
    const w = clamp(current.width + delta, minSize, Math.max(minSize, maxW));
    const h = w / normRatio;
    return clampNormalizedRect({ x: right0 - w, y: top0, width: w, height: h });
  }

  // ── Esquina Superior Derecha (ne): Ancla fija en Inferior Izquierda (left0, bottom0)
  if (handle === "ne") {
    const delta = Math.abs(deltaNormX) > Math.abs(deltaNormY * normRatio)
      ? deltaNormX
      : -deltaNormY * normRatio;
    const maxW = Math.min(1 - left0, bottom0 * normRatio);
    const w = clamp(current.width + delta, minSize, Math.max(minSize, maxW));
    const h = w / normRatio;
    return clampNormalizedRect({ x: left0, y: bottom0 - h, width: w, height: h });
  }

  // ── Esquina Superior Izquierda (nw): Ancla fija en Inferior Derecha (right0, bottom0)
  if (handle === "nw") {
    const delta = Math.abs(deltaNormX) > Math.abs(deltaNormY * normRatio)
      ? -deltaNormX
      : -deltaNormY * normRatio;
    const maxW = Math.min(right0, bottom0 * normRatio);
    const w = clamp(current.width + delta, minSize, Math.max(minSize, maxW));
    const h = w / normRatio;
    return clampNormalizedRect({ x: right0 - w, y: bottom0 - h, width: w, height: h });
  }

  // ── Borde Este (e): Ancla fija en Borde Izquierdo (left0)
  if (handle === "e") {
    const maxW = Math.min(1 - left0, 1 * normRatio);
    const w = clamp(current.width + deltaNormX, minSize, Math.max(minSize, maxW));
    const h = w / normRatio;
    const centerY = top0 + current.height / 2;
    let y = centerY - h / 2;
    if (y < 0) y = 0;
    if (y + h > 1) y = 1 - h;
    return clampNormalizedRect({ x: left0, y, width: w, height: h });
  }

  // ── Borde Oeste (w): Ancla fija en Borde Derecho (right0)
  if (handle === "w") {
    const maxW = Math.min(right0, 1 * normRatio);
    const w = clamp(current.width - deltaNormX, minSize, Math.max(minSize, maxW));
    const h = w / normRatio;
    const centerY = top0 + current.height / 2;
    let y = centerY - h / 2;
    if (y < 0) y = 0;
    if (y + h > 1) y = 1 - h;
    return clampNormalizedRect({ x: right0 - w, y, width: w, height: h });
  }

  // ── Borde Sur (s): Ancla fija en Borde Superior (top0)
  if (handle === "s") {
    const maxH = Math.min(1 - top0, 1 / normRatio);
    const h = clamp(current.height + deltaNormY, minSize, Math.max(minSize, maxH));
    const w = h * normRatio;
    const centerX = left0 + current.width / 2;
    let x = centerX - w / 2;
    if (x < 0) x = 0;
    if (x + w > 1) x = 1 - w;
    return clampNormalizedRect({ x, y: top0, width: w, height: h });
  }

  // ── Borde Norte (n): Ancla fija en Borde Inferior (bottom0)
  if (handle === "n") {
    const maxH = Math.min(bottom0, 1 / normRatio);
    const h = clamp(current.height - deltaNormY, minSize, Math.max(minSize, maxH));
    const w = h * normRatio;
    const centerX = left0 + current.width / 2;
    let x = centerX - w / 2;
    if (x < 0) x = 0;
    if (x + w > 1) x = 1 - w;
    return clampNormalizedRect({ x, y: bottom0 - h, width: w, height: h });
  }

  return current;
}
