import MagicWand from "magic-wand-tool";

export interface ColorSample {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  a: number;
  hex: string;
}

export interface MagicWandOptions {
  tolerance: number; // 0 - 100
  feather: number; // 0 - 20
  mode: "connected" | "global";
  expand?: number; // 0 - 15 px to grow/dilate the selection
  invert?: boolean;
}

export interface BrushPoint {
  x: number;
  y: number;
  radius: number;
  action: "erase" | "restore";
}

/**
 * Converts RGB to hex string
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (c: number) => c.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Creates an empty binary mask of dimensions width * height
 */
export function createEmptyMask(width: number, height: number): Uint8Array {
  return new Uint8Array(width * height);
}

/**
 * Applies multi-point magic wand selection on imageData
 */
export function computeMagicWandMask(
  imageData: ImageData,
  samples: ColorSample[],
  options: MagicWandOptions,
  existingManualMask?: Uint8Array | null
): Uint8Array {
  const { width, height, data } = imageData;
  const totalPixels = width * height;
  let mask = new Uint8Array(totalPixels);

  if (samples.length === 0 && !existingManualMask) {
    return mask;
  }

  const { tolerance, mode } = options;

  if (samples.length > 0) {
    if (mode === "connected") {
      // Scanline flood-fill for each sampled point using magic-wand-tool
      const imageObj = {
        data,
        width,
        height,
        bytes: 4,
      };

      for (const sample of samples) {
        const px = Math.min(Math.max(0, Math.round(sample.x)), width - 1);
        const py = Math.min(Math.max(0, Math.round(sample.y)), height - 1);

        try {
          const floodResult = MagicWand.floodFill(imageObj, px, py, tolerance, null, true);
          if (floodResult && floodResult.data) {
            const floodData = floodResult.data;
            for (let i = 0; i < totalPixels; i++) {
              if (floodData[i] === 1) {
                mask[i] = 1;
              }
            }
          }
        } catch (e) {
          console.warn("[MagicWand] floodFill error:", e);
        }
      }
    } else {
      // Global color matching across all pixels
      const colorSamples = samples.map((s) => ({ r: s.r, g: s.g, b: s.b }));
      const tolSq = tolerance * tolerance * 3;

      for (let i = 0, p = 0; p < totalPixels; p++, i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        for (const s of colorSamples) {
          const dr = r - s.r;
          const dg = g - s.g;
          const db = b - s.b;
          const distSq = dr * dr + dg * dg + db * db;
          if (distSq <= tolSq) {
            mask[p] = 1;
            break;
          }
        }
      }
    }
  }

  // Grow / Expand the selection (dilate mask) to eliminate halos
  if (options.expand && options.expand > 0) {
    const r = Math.min(15, Math.round(options.expand));
    const dilated = new Uint8Array(totalPixels);
    dilated.set(mask);

    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        if (mask[rowOffset + x] === 1) {
          const minY = Math.max(0, y - r);
          const maxY = Math.min(height - 1, y + r);
          const minX = Math.max(0, x - r);
          const maxX = Math.min(width - 1, x + r);
          for (let py = minY; py <= maxY; py++) {
            const prow = py * width;
            for (let px = minX; px <= maxX; px++) {
              dilated[prow + px] = 1;
            }
          }
        }
      }
    }
    mask = dilated;
  }

  // Merge manual brush edits if any
  if (existingManualMask) {
    for (let i = 0; i < totalPixels; i++) {
      const manualVal = existingManualMask[i];
      // 1 = forced background (erased), 2 = forced foreground (restored)
      if (manualVal === 1) {
        mask[i] = 1;
      } else if (manualVal === 2) {
        mask[i] = 0;
      }
    }
  }

  if (options.invert) {
    for (let i = 0; i < totalPixels; i++) {
      mask[i] = mask[i] === 1 ? 0 : 1;
    }
  }

  return mask;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let c = hex.replace("#", "").trim();
  if (c.length === 3) c = c.split("").map((x) => x + x).join("");
  const num = parseInt(c, 16);
  if (isNaN(num)) return { r: 0, g: 0, b: 0 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * Applies feathering / edge smoothing on a binary mask using O(1) sliding window box blur.
 * Returns an alpha channel array [0..255] where 0 = transparent (removed background), 255 = opaque (foreground)
 */
export function applyFeatherToMask(
  mask: Uint8Array,
  width: number,
  height: number,
  featherRadius: number
): Uint8ClampedArray {
  const totalPixels = width * height;
  const alphaMap = new Uint8ClampedArray(totalPixels);

  // Initial alpha: mask=1 is background (alpha 0), mask=0 is foreground (alpha 255)
  for (let i = 0; i < totalPixels; i++) {
    alphaMap[i] = mask[i] === 1 ? 0 : 255;
  }

  if (featherRadius <= 0) {
    return alphaMap;
  }

  const r = Math.min(20, Math.round(featherRadius));
  const temp = new Uint8ClampedArray(totalPixels);
  const winSize = 2 * r + 1;

  // Horizontal sliding window
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let k = -r; k <= r; k++) {
      const px = Math.min(width - 1, Math.max(0, k));
      sum += alphaMap[row + px];
    }
    temp[row] = Math.round(sum / winSize);

    for (let x = 1; x < width; x++) {
      const addX = Math.min(width - 1, x + r);
      const remX = Math.max(0, x - r - 1);
      sum += alphaMap[row + addX] - alphaMap[row + remX];
      temp[row + x] = Math.round(sum / winSize);
    }
  }

  // Vertical sliding window
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) {
      const py = Math.min(height - 1, Math.max(0, k));
      sum += temp[py * width + x];
    }
    alphaMap[x] = Math.round(sum / winSize);

    for (let y = 1; y < height; y++) {
      const addY = Math.min(height - 1, y + r);
      const remY = Math.max(0, y - r - 1);
      sum += temp[addY * width + x] - temp[remY * width + x];
      alphaMap[y * width + x] = Math.round(sum / winSize);
    }
  }

  return alphaMap;
}

/**
 * Applies brush stroke to the manual mask buffer:
 * action 'erase' sets pixel to 1 (forced background)
 * action 'restore' sets pixel to 2 (forced foreground)
 */
export function paintBrushOnMask(
  manualMask: Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  action: "erase" | "restore"
): void {
  const val = action === "erase" ? 1 : 2;
  const rSq = radius * radius;
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(width - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(height - 1, Math.ceil(cy + radius));

  for (let y = minY; y <= maxY; y++) {
    const dy = y - cy;
    const dySq = dy * dy;
    const rowOffset = y * width;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      if (dx * dx + dySq <= rSq) {
        manualMask[rowOffset + x] = val;
      }
    }
  }
}

/**
 * Renders cut-out ImageData from source image and alpha map
 */
export function renderCutoutImageData(
  sourceImageData: ImageData,
  alphaMap: Uint8ClampedArray
): ImageData {
  const { width, height, data: srcData } = sourceImageData;
  const output = new ImageData(width, height);
  const outData = output.data;
  const totalPixels = width * height;

  for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
    const a = (srcData[i + 3] * alphaMap[p]) / 255;
    outData[i] = srcData[i];
    outData[i + 1] = srcData[i + 1];
    outData[i + 2] = srcData[i + 2];
    outData[i + 3] = Math.round(a);
  }

  return output;
}

/**
 * Loads a File or Blob into an ImageData object via off-screen canvas
 */
export async function loadImageDataFromBlob(blob: Blob | File): Promise<{
  imageData: ImageData;
  width: number;
  height: number;
}> {
  const bitmap = await createImageBitmap(blob);
  const width = bitmap.width;
  const height = bitmap.height;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No se pudo obtener el contexto 2D");

  ctx.drawImage(bitmap, 0, 0);
  const imageData = ctx.getImageData(0, 0, width, height);
  bitmap.close();

  return { imageData, width, height };
}

/**
 * Converts ImageData into a PNG Blob
 */
export async function imageDataToBlob(imageData: ImageData): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo crear contexto de canvas para exportar");

  ctx.putImageData(imageData, 0, 0);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Fallo al generar Blob de imagen"));
    }, "image/png");
  });
}

