import MagicWand from "magic-wand-tool";
const Wand = (MagicWand as any)?.default || MagicWand;

/**
 *
 * Architecture:
 * 1. Base Canvas/Buffer: Original RGBA ImageData.
 * 2. Mask Buffer: Uint8Array of 1 byte per pixel (0 = transparent, 255 = visible).
 *    1920x1080 = 2MB vs 8MB.
 * 3. Composed Preview Buffer: RGBA ImageData updated directly.
 * 4. RAF Render Loop: Single requestAnimationFrame loop at fixed 60fps/120fps.
 *    Only repaints when needsDraw is true. Never triggers React/Preact rerenders.
 * 5. Scanline flood fill with magic-wand-tool & global color matching.
 * 6. O(N) 2-pass sliding window box blur for feathering.
 * 7. Fast binary dilation for halo removal.
 * 8. Full snapshot & restore for Undo/Redo.
 * ─────────────────────────────────────────────────────────────────
 */

export interface ColorSample {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  a: number;
  hex: string;
}

export class BgRemovalEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  private baseImageData: ImageData | null = null;
  private previewImageData: ImageData | null = null;

  // Master mask: 0 = transparent (erased), 255 = visible (foreground)
  private maskBuffer: Uint8Array | null = null;
  // Manual brush override mask: 0 = untouched, 1 = forced erase, 2 = forced restore
  private manualBrushMask: Uint8Array | null = null;
  // AI base mask when an AI cutout was generated
  private aiBaseMask: Uint8Array | null = null;

  // Reusable working buffers for 0-allocation, 60fps real-time slider manipulation
  private tempMaskA: Uint8Array | null = null;
  private tempMaskB: Uint8Array | null = null;
  private visitedBuffer: Uint8Array | null = null;
  private colZeroBuffer: Int32Array | null = null;
  private colSumsBuffer: Int32Array | null = null;

  public width: number = 0;
  public height: number = 0;

  private needsDraw: boolean = false;
  private rafId: number | null = null;

  // Track if current image was loaded and if any edit has been performed
  public isReady: boolean = false;
  public hasEdits: boolean = false;

  constructor() {
    if (typeof window !== "undefined") {
      this.startLoop();
    }
  }

  // ── Canvas Lifecycle ──────────────────────────────────────────

  public attachCanvas(canvas: HTMLCanvasElement): void {
    if (this.canvas === canvas) return;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (this.ctx) {
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = "high";
    }

    if (this.width > 0 && this.height > 0) {
      canvas.width = this.width;
      canvas.height = this.height;
      this.needsDraw = true;
    }

    this.startLoop();
  }

  public detachCanvas(): void {
    this.canvas = null;
    this.ctx = null;
  }

  private startLoop(): void {
    if (typeof window === "undefined" || typeof requestAnimationFrame === "undefined") {
      return;
    }
    if (this.rafId !== null) return;

    const loop = () => {
      if (this.needsDraw && this.ctx && this.previewImageData) {
        this.ctx.putImageData(this.previewImageData, 0, 0);
        this.needsDraw = false;
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas = null;
    this.ctx = null;
    this.baseImageData = null;
    this.previewImageData = null;
    this.maskBuffer = null;
    this.manualBrushMask = null;
    this.tempMaskA = null;
    this.tempMaskB = null;
    this.visitedBuffer = null;
    this.colZeroBuffer = null;
    this.colSumsBuffer = null;
  }

  // ── Image Loading ─────────────────────────────────────────────
  public async loadImage(file: File): Promise<{ width: number; height: number }> {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, {
        premultiplyAlpha: "none",
        colorSpaceConversion: "default",
        imageOrientation: "from-image",
      });
    } catch {
      bitmap = await createImageBitmap(file);
    }

    this.width = bitmap.width;
    this.height = bitmap.height;

    // Offscreen canvas to extract initial RGBA data with max quality
    const offscreen = document.createElement("canvas");
    offscreen.width = this.width;
    offscreen.height = this.height;
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
    if (!offCtx) throw new Error("Could not acquire 2D context");

    offCtx.imageSmoothingEnabled = true;
    offCtx.imageSmoothingQuality = "high";
    offCtx.drawImage(bitmap, 0, 0);
    bitmap.close();

    this.baseImageData = offCtx.getImageData(0, 0, this.width, this.height);
    const totalPixels = this.width * this.height;

    // Allocate 1-byte mask buffer (default all 255 = visible)
    this.maskBuffer = new Uint8Array(totalPixels);
    this.maskBuffer.fill(255);

    // Allocate manual brush mask (0 = none, 1 = erase, 2 = restore)
    this.manualBrushMask = new Uint8Array(totalPixels);

    // Allocate reusable zero-allocation buffers
    this.tempMaskA = new Uint8Array(totalPixels);
    this.tempMaskB = new Uint8Array(totalPixels);
    this.visitedBuffer = new Uint8Array(totalPixels);
    this.colZeroBuffer = new Int32Array(this.width);
    this.colSumsBuffer = new Int32Array(this.width);

    // Allocate preview ImageData
    this.previewImageData = new ImageData(this.width, this.height);
    // Copy RGB and initial alpha from base
    this.previewImageData.data.set(this.baseImageData.data);

    if (this.canvas) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      if (this.ctx) {
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = "high";
      }
    }

    this.isReady = true;
    this.hasEdits = false;
    this.aiBaseMask = null;
    this.needsDraw = true;

    return { width: this.width, height: this.height };
  }

  /**
   * Initializes or updates engine from an AI cutout result (Blob)
   */
  public async loadFromCutout(blob: Blob): Promise<void> {
    const bitmap = await createImageBitmap(blob);
    const w = bitmap.width;
    const h = bitmap.height;

    const offscreen = document.createElement("canvas");
    offscreen.width = w;
    offscreen.height = h;
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
    if (!offCtx) return;

    offCtx.drawImage(bitmap, 0, 0);
    bitmap.close();

    const cutoutData = offCtx.getImageData(0, 0, w, h);
    const totalPixels = w * h;

    if (!this.maskBuffer || this.width !== w || this.height !== h) {
      this.width = w;
      this.height = h;
      this.maskBuffer = new Uint8Array(totalPixels);
      this.manualBrushMask = new Uint8Array(totalPixels);
      this.tempMaskA = new Uint8Array(totalPixels);
      this.tempMaskB = new Uint8Array(totalPixels);
      this.visitedBuffer = new Uint8Array(totalPixels);
      this.colZeroBuffer = new Int32Array(w);
      this.colSumsBuffer = new Int32Array(w);
      this.previewImageData = new ImageData(w, h);
      if (this.canvas) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    // Set maskBuffer from the cutout's alpha channel
    const cData = cutoutData.data;
    const mask = this.maskBuffer!;
    const preview = this.previewImageData!;
    this.aiBaseMask = new Uint8Array(totalPixels);

    for (let p = 0; p < totalPixels; p++) {
      const alpha = cData[p * 4 + 3];
      mask[p] = alpha;
      this.aiBaseMask[p] = alpha;
    }

    // Copy cutout pixels to preview
    preview.data.set(cData);

    this.isReady = true;
    this.hasEdits = true;
    this.needsDraw = true;
  }

  // ── High Performance Direct Brush (0ms, 60fps) ────────────────
  public applyBrushStroke(
    cx: number,
    cy: number,
    radius: number,
    action: "erase" | "restore"
  ): void {
    if (!this.baseImageData || !this.previewImageData || !this.maskBuffer) return;

    this.hasEdits = true;
    const w = this.width;
    const h = this.height;
    const r = Math.max(1, Math.round(radius));
    const rSq = r * r;

    const minX = Math.max(0, Math.floor(cx - r));
    const maxX = Math.min(w - 1, Math.ceil(cx + r));
    const minY = Math.max(0, Math.floor(cy - r));
    const maxY = Math.min(h - 1, Math.ceil(cy + r));

    const isErase = action === "erase";
    const maskVal = isErase ? 0 : 255;
    const manualVal = isErase ? 1 : 2;

    const mask = this.maskBuffer;
    const manual = this.manualBrushMask;
    const previewData = this.previewImageData.data;
    const baseData = this.baseImageData.data;

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const dySq = dy * dy;
      const row = y * w;

      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        if (dx * dx + dySq <= rSq) {
          const idx = row + x;
          mask[idx] = maskVal;
          if (manual) manual[idx] = manualVal;

          const p4 = idx * 4;
          if (isErase) {
            previewData[p4 + 3] = 0;
          } else {
            // Restore original pixel color & alpha
            previewData[p4] = baseData[p4];
            previewData[p4 + 1] = baseData[p4 + 1];
            previewData[p4 + 2] = baseData[p4 + 2];
            previewData[p4 + 3] = baseData[p4 + 3];
          }
        }
      }
    }

    this.needsDraw = true;
  }

  // ── Fast Flood Fill / Color Match (Magic Wand) ────────────────
  public applyMagicWand(
    startX: number,
    startY: number,
    tolerance: number,
    mode: "connected" | "global"
  ): void {
    if (!this.baseImageData || !this.previewImageData || !this.maskBuffer) return;

    this.hasEdits = true;
    const w = this.width;
    const h = this.height;
    const totalPixels = w * h;

    const px = Math.min(Math.max(0, Math.round(startX)), w - 1);
    const py = Math.min(Math.max(0, Math.round(startY)), h - 1);

    const baseData = this.baseImageData.data;
    const mask = this.maskBuffer;
    const previewData = this.previewImageData.data;

    // Threshold 0..255 from tolerance 0..100
    const colorThreshold = Math.max(1, Math.round((tolerance / 100) * 255));

    if (mode === "connected") {
      const imageObj = {
        data: baseData,
        width: w,
        height: h,
        bytes: 4,
      };

      try {
        const floodResult = Wand.floodFill(imageObj, px, py, colorThreshold, null, true);
        if (floodResult && floodResult.data) {
          const floodData: Uint8Array = floodResult.data;
          for (let p = 0; p < totalPixels; p++) {
            if (floodData[p] === 1) {
              mask[p] = 0; // erase
              previewData[p * 4 + 3] = 0;
            }
          }
        }
      } catch (e) {
        console.warn("[BgRemovalEngine] Wand.floodFill error:", e);
      }
    } else {
      // Global matching
      const startIdx = (py * w + px) * 4;
      const tr = baseData[startIdx];
      const tg = baseData[startIdx + 1];
      const tb = baseData[startIdx + 2];
      const maxTolSq = colorThreshold * colorThreshold * 3;

      for (let p = 0; p < totalPixels; p++) {
        const p4 = p * 4;
        const dr = baseData[p4] - tr;
        const dg = baseData[p4 + 1] - tg;
        const db = baseData[p4 + 2] - tb;
        if (dr * dr + dg * dg + db * db <= maxTolSq) {
          mask[p] = 0;
          previewData[p4 + 3] = 0;
        }
      }
    }

    this.needsDraw = true;
  }

  // ── Recompute Whole Mask (Sliders: Tolerance, Feather, Expand) ─

  public recomputeFromSettings(
    samples: ColorSample[],
    options: {
      tolerance: number;
      feather: number;
      expand: number;
      mode: "connected" | "global";
      invert?: boolean;
    }
  ): void {
    if (!this.baseImageData || !this.previewImageData) return;

    const w = this.width;
    const h = this.height;
    const totalPixels = w * h;
    const baseData = this.baseImageData.data;
    const previewData = this.previewImageData.data;

    // Allocate / reuse working buffer for newMask
    const newMask = this.tempMaskA || new Uint8Array(totalPixels);

    if (this.aiBaseMask) {
      newMask.set(this.aiBaseMask);
    } else {
      newMask.fill(255);
    }

    const colorThreshold = Math.max(1, Math.round((options.tolerance / 100) * 255));

    if (samples.length > 0) {
      if (options.mode === "connected") {
        const imageObj = {
          data: baseData,
          width: w,
          height: h,
          bytes: 4,
        };

        for (const sample of samples) {
          const px = Math.min(Math.max(0, Math.round(sample.x)), w - 1);
          const py = Math.min(Math.max(0, Math.round(sample.y)), h - 1);

          try {
            const floodResult = Wand.floodFill(imageObj, px, py, colorThreshold, null, true);
            if (floodResult && floodResult.data) {
              const floodData: Uint8Array = floodResult.data;
              for (let p = 0; p < totalPixels; p++) {
                if (floodData[p] === 1) {
                  newMask[p] = 0;
                }
              }
            }
          } catch (e) {
            console.warn("[BgRemovalEngine] floodFill recompute error:", e);
          }
        }
      } else {
        // Global matching
        const tolSq = colorThreshold * colorThreshold * 3;
        for (let p = 0; p < totalPixels; p++) {
          const p4 = p * 4;
          const r = baseData[p4];
          const g = baseData[p4 + 1];
          const b = baseData[p4 + 2];

          for (const s of samples) {
            const dr = r - s.r;
            const dg = g - s.g;
            const db = b - s.b;
            if (dr * dr + dg * dg + db * db <= tolSq) {
              newMask[p] = 0;
              break;
            }
          }
        }
      }
    }

    // Expand (grow erased region to kill halos) - 1D separable dilation
    let processedMask = newMask;
    if (options.expand > 0) {
      processedMask = this.dilateMask(newMask, options.expand);
    }

    // Apply manual brush overrides (1 = force erase 0, 2 = force restore 255)
    if (this.manualBrushMask) {
      const manual = this.manualBrushMask;
      for (let p = 0; p < totalPixels; p++) {
        if (manual[p] === 1) {
          processedMask[p] = 0;
        } else if (manual[p] === 2) {
          processedMask[p] = 255;
        }
      }
    }

    if (options.invert) {
      for (let p = 0; p < totalPixels; p++) {
        processedMask[p] = processedMask[p] === 0 ? 255 : 0;
      }
    }

    // Feather (fast 2-pass sliding window box blur on Uint8Array)
    let alphaMap = processedMask;
    if (options.feather > 0) {
      alphaMap = this.boxBlurMask(processedMask, options.feather);
    }

    if (!this.maskBuffer) {
      this.maskBuffer = new Uint8Array(totalPixels);
    }
    this.maskBuffer.set(processedMask);

    // Compose final preview ImageData (refresh RGB and apply alphaMap)
    for (let p = 0; p < totalPixels; p++) {
      const p4 = p * 4;
      previewData[p4] = baseData[p4];
      previewData[p4 + 1] = baseData[p4 + 1];
      previewData[p4 + 2] = baseData[p4 + 2];
      previewData[p4 + 3] = alphaMap[p];
    }

    this.hasEdits = samples.length > 0 || Boolean(this.aiBaseMask) || Boolean(this.manualBrushMask && this.manualBrushMask.some(v => v !== 0));
    this.needsDraw = true;
  }

  // ── Fast 2-Pass Box Blur (Row-Major Linear Traversal) ──────────

  private boxBlurMask(mask: Uint8Array, radius: number): Uint8Array {
    const w = this.width;
    const h = this.height;
    const r = Math.min(20, Math.round(radius));
    if (r <= 0 || !this.tempMaskA || !this.tempMaskB) return mask;

    const temp = mask === this.tempMaskA ? this.tempMaskB : this.tempMaskA;
    const result = mask === this.tempMaskA ? this.tempMaskA : this.tempMaskB;
    const winSize = 2 * r + 1;

    // Pass 1: Horizontal sliding window
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let k = -r; k <= r; k++) {
        const px = Math.min(w - 1, Math.max(0, k));
        sum += mask[row + px];
      }
      temp[row] = Math.round(sum / winSize);

      for (let x = 1; x < w; x++) {
        const addX = Math.min(w - 1, x + r);
        const remX = Math.max(0, x - r - 1);
        sum += mask[row + addX] - mask[row + remX];
        temp[row + x] = Math.round(sum / winSize);
      }
    }

    // Pass 2: Vertical sliding window (row-major access, 100% cache hits)
    const sums = this.colSumsBuffer || new Int32Array(w);
    sums.fill(0);

    for (let k = -r; k <= r; k++) {
      const py = Math.min(h - 1, Math.max(0, k));
      const row = py * w;
      for (let x = 0; x < w; x++) {
        sums[x] += temp[row + x];
      }
    }

    for (let x = 0; x < w; x++) {
      result[x] = Math.round(sums[x] / winSize);
    }

    for (let y = 1; y < h; y++) {
      const addRow = Math.min(h - 1, y + r) * w;
      const remRow = Math.max(0, y - r - 1) * w;
      const outRow = y * w;
      for (let x = 0; x < w; x++) {
        sums[x] += temp[addRow + x] - temp[remRow + x];
        result[outRow + x] = Math.round(sums[x] / winSize);
      }
    }

    return result;
  }

  // ── Fast Separable 1D Binary Dilation (Row-Major Linear Traversal) ─

  private dilateMask(mask: Uint8Array, radius: number): Uint8Array {
    const w = this.width;
    const h = this.height;
    const r = Math.min(15, Math.round(radius));
    if (r <= 0 || !this.tempMaskA || !this.tempMaskB) return mask;

    const horiz = this.tempMaskA === mask ? this.tempMaskB : this.tempMaskA;
    const vert = this.tempMaskA === mask ? this.tempMaskA : this.tempMaskB;

    // Pass 1: Horizontal 1D dilation (erased pixels 0 expand by r horizontally)
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let lastZero = -999999;
      for (let x = 0; x < w; x++) {
        if (mask[row + x] === 0) lastZero = x;
        horiz[row + x] = (x - lastZero <= r) ? 0 : mask[row + x];
      }
      lastZero = 999999;
      for (let x = w - 1; x >= 0; x--) {
        if (mask[row + x] === 0) lastZero = x;
        if (lastZero - x <= r) horiz[row + x] = 0;
      }
    }

    // Pass 2: Vertical 1D dilation (row-major memory access, 100% cache hits)
    const colZero = this.colZeroBuffer || new Int32Array(w);
    colZero.fill(-999999);

    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        if (horiz[idx] === 0) colZero[x] = y;
        vert[idx] = (y - colZero[x] <= r) ? 0 : horiz[idx];
      }
    }

    colZero.fill(999999);
    for (let y = h - 1; y >= 0; y--) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        if (horiz[idx] === 0) colZero[x] = y;
        if (colZero[x] - y <= r) vert[idx] = 0;
      }
    }

    return vert;
  }

  // ── Reset & Export ────────────────────────────────────────────

  public reset(): void {
    if (!this.baseImageData || !this.previewImageData || !this.maskBuffer) return;
    this.maskBuffer.fill(255);
    if (this.manualBrushMask) this.manualBrushMask.fill(0);
    this.aiBaseMask = null;
    this.previewImageData.data.set(this.baseImageData.data);
    this.hasEdits = false;
    this.needsDraw = true;
  }

  public getSnapshot(): {
    mask: Uint8Array;
    manualMask: Uint8Array;
    hasEdits: boolean;
    aiBaseMask: Uint8Array | null;
  } | null {
    if (!this.maskBuffer || !this.manualBrushMask) return null;
    return {
      mask: new Uint8Array(this.maskBuffer),
      manualMask: new Uint8Array(this.manualBrushMask),
      hasEdits: this.hasEdits,
      aiBaseMask: this.aiBaseMask ? new Uint8Array(this.aiBaseMask) : null,
    };
  }

  public restoreSnapshot(snapshot: {
    mask: Uint8Array;
    manualMask: Uint8Array;
    hasEdits: boolean;
    aiBaseMask: Uint8Array | null;
  }): void {
    if (!this.baseImageData || !this.previewImageData) return;
    const totalPixels = this.width * this.height;
    if (!this.maskBuffer) this.maskBuffer = new Uint8Array(totalPixels);
    if (!this.manualBrushMask) this.manualBrushMask = new Uint8Array(totalPixels);

    this.maskBuffer.set(snapshot.mask);
    this.manualBrushMask.set(snapshot.manualMask);
    this.hasEdits = snapshot.hasEdits;
    this.aiBaseMask = snapshot.aiBaseMask ? new Uint8Array(snapshot.aiBaseMask) : null;

    const baseData = this.baseImageData.data;
    const previewData = this.previewImageData.data;

    for (let p = 0; p < totalPixels; p++) {
      const p4 = p * 4;
      previewData[p4] = baseData[p4];
      previewData[p4 + 1] = baseData[p4 + 1];
      previewData[p4 + 2] = baseData[p4 + 2];
      previewData[p4 + 3] = snapshot.mask[p];
    }

    this.needsDraw = true;
  }

  public async exportBlob(): Promise<Blob | null> {
    if (!this.previewImageData) return null;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = this.width;
    exportCanvas.height = this.height;
    const ctx = exportCanvas.getContext("2d");
    if (!ctx) return null;

    ctx.putImageData(this.previewImageData, 0, 0);

    return new Promise<Blob | null>((resolve) => {
      exportCanvas.toBlob((blob) => {
        resolve(blob);
      }, "image/png");
    });
  }

  public getColorAt(x: number, y: number): { r: number; g: number; b: number; hex: string } | null {
    if (!this.baseImageData) return null;
    const px = Math.min(Math.max(0, Math.round(x)), this.width - 1);
    const py = Math.min(Math.max(0, Math.round(y)), this.height - 1);
    const idx = (py * this.width + px) * 4;
    const r = this.baseImageData.data[idx];
    const g = this.baseImageData.data[idx + 1];
    const b = this.baseImageData.data[idx + 2];
    const toHex = (c: number) => c.toString(16).padStart(2, "0");
    const hex = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    return { r, g, b, hex };
  }
}

// Global engine singleton
export const bgRemovalEngine = new BgRemovalEngine();
