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

export const SOCIAL_PRESETS_INFO: Record<
  AspectRatioPreset,
  { label: string; ratioText: string; description: string; icon: string }
> = {
  free: {
    label: "Libre",
    ratioText: "Personalizado",
    description: "Sin restricción de proporciones",
    icon: "Maximize2",
  },
  "1:1": {
    label: "Cuadrado",
    ratioText: "1:1",
    description: "Instagram Post, Avatar, WhatsApp",
    icon: "Square",
  },
  "9:16": {
    label: "Vertical",
    ratioText: "9:16",
    description: "TikTok, Reels, IG Stories, Shorts",
    icon: "Smartphone",
  },
  "16:9": {
    label: "Panorámico",
    ratioText: "16:9",
    description: "YouTube Vídeo, Miniatura, Twitter",
    icon: "Tv",
  },
  "4:5": {
    label: "Retrato",
    ratioText: "4:5",
    description: "Instagram Post Retrato Vertical",
    icon: "Image",
  },
  "4:3": {
    label: "Estándar",
    ratioText: "4:3",
    description: "Fotografía estándar y web clásica",
    icon: "Monitor",
  },
  "3:2": {
    label: "Cámara",
    ratioText: "3:2",
    description: "Sensor DSLR / Fotografía clásica",
    icon: "Camera",
  },
  "2:3": {
    label: "Póster",
    ratioText: "2:3",
    description: "Retrato Vertical Estándar",
    icon: "RectangleVertical",
  },
  "21:9": {
    label: "Cinemático",
    ratioText: "21:9",
    description: "Cabeceras Ultra-Wide & Banners",
    icon: "Film",
  },
};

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
  if (handle === "move") {
    const newX = clamp(current.x + deltaNormX, 0, 1 - current.width);
    const newY = clamp(current.y + deltaNormY, 0, 1 - current.height);
    return { ...current, x: newX, y: newY };
  }

  let { x, y, width, height } = current;
  const minSize = 0.05;

  if (handle.includes("e")) {
    width = clamp(width + deltaNormX, minSize, 1 - x);
  }
  if (handle.includes("s")) {
    height = clamp(height + deltaNormY, minSize, 1 - y);
  }
  if (handle.includes("w")) {
    const newWidth = clamp(width - deltaNormX, minSize, x + width);
    x += width - newWidth;
    width = newWidth;
  }
  if (handle.includes("n")) {
    const newHeight = clamp(height - deltaNormY, minSize, y + height);
    y += height - newHeight;
    height = newHeight;
  }

  // Constrain aspect ratio if locked
  if (aspectRatio && imageAspect > 0) {
    // aspectRatio = (width * imageWidth) / (height * imageHeight)
    // => normRatio = aspectRatio / imageAspect
    const normRatio = aspectRatio / imageAspect;

    if (handle === "e" || handle === "w") {
      height = width / normRatio;
      if (y + height > 1) {
        height = 1 - y;
        width = height * normRatio;
      }
    } else if (handle === "n" || handle === "s") {
      width = height * normRatio;
      if (x + width > 1) {
        width = 1 - x;
        height = width / normRatio;
      }
    } else {
      // Corner handle
      const candidateHeight = width / normRatio;
      if (candidateHeight <= 1 - y) {
        height = candidateHeight;
      } else {
        height = 1 - y;
        width = height * normRatio;
      }
    }
  }

  return clampNormalizedRect({ x, y, width, height });
}
