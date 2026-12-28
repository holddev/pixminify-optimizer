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

export type SamMaskOp = "add" | "subtract";

/**
 * A single point-prompted mask produced by SlimSAM. Only its bounding box is
 * stored (cropped Uint8Array) to keep many clicks cheap in memory.
 */
export interface SamMaskPatch {
  id: string;
  op: SamMaskOp;
  x: number;
  y: number;
  w: number;
  h: number;
  mask: Uint8Array;
  /**
   * Decontaminated RGB (3 bytes/px) produced for `add` patches. Kept so
   * `restoreSnapshot` can rebuild the refined RGB layer without storing a full
   * RGBA copy per history entry.
   */
  rgb?: Uint8ClampedArray;
  /** Raw logits retained for lossless replay & hair refinement. */
  logits?: Float32Array;
  logitWidth?: number;
  logitHeight?: number;
  reshapedSize?: [number, number];
  padSize?: number;
}

export interface BgRemovalSnapshot {
  mask: Uint8Array;
  manualMask: Uint8Array;
  hasEdits: boolean;
  aiBaseMask: Uint8Array | null;
  refinedSamAlpha: Uint8Array | null;
  samOps: SamMaskPatch[];
  /** First `+ Conservar` click on a clean image isolates the object. */
  samIsolate: boolean;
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
  // Combined refined alpha mask produced by refine.worker.ts for SlimSAM
  private refinedSamAlpha: Uint8Array | null = null;
  // Foreground-decontaminated RGB buffer produced by Blur-Fusion (0.05 < α < 0.95)
  private refinedRgbData: Uint8ClampedArray | null = null;
  // Sequential point-prompted masks from SlimSAM (applied on top of the wand)
  private samOps: SamMaskPatch[] = [];
  // When the user starts from a fully visible image, the first `+ Conservar`
  // click isolates the selected object instead of unioning with everything.
  private samIsolate: boolean = false;

  // Reusable working buffers for 0-allocation, 60fps real-time slider manipulation
  private tempMaskA: Uint8Array | null = null;
  private tempMaskB: Uint8Array | null = null;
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
      // Paint immediately on mount so switching <img> -> <canvas> has zero blank frame
      if (this.ctx && this.previewImageData) {
        this.ctx.putImageData(this.previewImageData, 0, 0);
        this.needsDraw = false;
      } else {
        this.needsDraw = true;
      }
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
    this.aiBaseMask = null;
    this.refinedSamAlpha = null;
    this.refinedRgbData = null;
    this.samOps = [];
    this.samIsolate = false;
    this.tempMaskA = null;
    this.tempMaskB = null;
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
    this.refinedSamAlpha = null;
    this.refinedRgbData = null;
    this.samOps = [];
    this.samIsolate = false;
    this.needsDraw = true;

    return { width: this.width, height: this.height };
  }

  /**
   * Installs an AI alpha mask as the shared base layer.
   *
   * Non-destructive by design: it only replaces `aiBaseMask`. Wand samples,
   * manual brush strokes and SlimSAM patches stay alive and are re-applied on
   * top by `recomputeFromSettings` (the caller recomposes right after this).
   * Isolation mode is turned off because a fresh AI base replaces that intent.
   *
   * @returns false when the mask does not match the loaded image size.
   */
  public loadFromAlphaMask(mask: Uint8Array, w: number, h: number): boolean {
    if (!this.baseImageData || !this.previewImageData || !this.maskBuffer) {
      return false;
    }

    if (w !== this.width || h !== this.height || mask.length !== w * h) {
      console.warn(
        "[BgRemovalEngine] AI mask size does not match the loaded image:",
        `${w}x${h} vs ${this.width}x${this.height}`
      );
      return false;
    }

    this.aiBaseMask = new Uint8Array(mask);
    this.refinedRgbData = null;
    this.refinedSamAlpha = null;
    this.maskBuffer.set(mask);
    this.samIsolate = false;

    this.isReady = true;
    this.hasEdits = true;
    this.needsDraw = true;
    return true;
  }

  /**
   * Installs a refined RGBA result from `refine.worker.ts` (alpha + Blur-Fusion
   * decontaminated RGB) as the AI base layer.
   */
  public loadFromRefinedAIResult(rgba: ImageData): boolean {
    if (!this.baseImageData || !this.previewImageData || !this.maskBuffer) {
      return false;
    }
    if (rgba.width !== this.width || rgba.height !== this.height) {
      return false;
    }

    const totalPixels = this.width * this.height;
    const mask = new Uint8Array(totalPixels);
    const src = rgba.data;
    for (let i = 0; i < totalPixels; i++) {
      mask[i] = src[i * 4 + 3];
    }

    this.aiBaseMask = mask;
    this.refinedRgbData = new Uint8ClampedArray(src);
    this.refinedSamAlpha = null;
    this.maskBuffer.set(mask);
    this.samIsolate = false;

    this.isReady = true;
    this.hasEdits = true;
    this.needsDraw = true;
    return true;
  }

  public getBaseImageData(): ImageData | null {
    return this.baseImageData;
  }

  /**
   * Returns a normalized Float32 alpha view [0..1] of the current master mask
   * for seeding `refine.worker.ts` combination passes.
   */
  public getAlphaFloat32(): Float32Array | null {
    if (!this.maskBuffer) return null;
    const out = new Float32Array(this.maskBuffer.length);
    const inv255 = 1 / 255;
    for (let i = 0; i < this.maskBuffer.length; i++) {
      out[i] = this.maskBuffer[i] * inv255;
    }
    return out;
  }

  /**
   * Base alpha used by the next SAM click.
   *
   * A first `+ Conservar` click on an untouched (mostly visible) image isolates
   * the object, so it starts from full transparency. Every other click starts
   * from the current master mask (AI cutout, wand or previous SAM result).
   */
  public getSamBaseAlpha(op: SamMaskOp): Float32Array | null {
    if (!this.maskBuffer) return null;
    const total = this.width * this.height;
    const out = new Float32Array(total);

    const isolate =
      op === "add" &&
      !this.samOps.some((patch) => patch.op === "add") &&
      this.isMaskMostlyVisible();
    if (isolate) return out; // zeros

    const inv255 = 1 / 255;
    for (let i = 0; i < total; i++) out[i] = this.maskBuffer[i] * inv255;
    return out;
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

  // ── SlimSAM Point Masks (shared, non-destructive layer) ───────

  /**
   * Removes a stored object patch. The combined refined alpha is discarded so
   * the caller can recompose from the remaining patches (`recomputeSharedMask`)
   * and re-run the combined refinement pass exactly once.
   *
   * @returns the removed patch (useful to restrict re-refinement to its bbox).
   */
  public removeSamOperation(id: string): SamMaskPatch | null {
    const removed = this.samOps.find((op) => op.id === id) ?? null;
    if (!removed) return null;

    this.samOps = this.samOps.filter((op) => op.id !== id);
    this.refinedSamAlpha = null;
    if (!this.samOps.some((op) => op.op === "add")) this.samIsolate = false;
    if (this.samOps.length === 0) {
      if (!this.aiBaseMask) this.refinedRgbData = null;
    }
    return removed;
  }

  public clearSamOperations(): void {
    this.samOps = [];
    this.samIsolate = false;
    this.refinedSamAlpha = null;
    if (!this.aiBaseMask) this.refinedRgbData = null;
  }

  public getSamOperationCount(): number {
    return this.samOps.length;
  }

  /**
   * Installs the refined result of one SAM click.
   *
   * `objectAlpha` is the raw (sigmoid) object alpha inside `bbox`, before
   * combination/refinement; it is stored as the patch so the click stack can be
   * replayed (`add` → max, `subtract` → min(α, 1 - α_obj)).
   *
   * `rgba` is the full-image refined combination (object merged over the base).
   * Its alpha becomes the authoritative combined mask, and its RGB inside
   * `bbox` replaces the decontaminated foreground color.
   */
  public installSamRefinedResult(
    meta: {
      id: string;
      op: SamMaskOp;
      logits?: Float32Array;
      logitWidth?: number;
      logitHeight?: number;
      reshapedSize?: [number, number];
      padSize?: number;
    },
    objectAlpha: Float32Array,
    bbox: { x: number; y: number; width: number; height: number },
    rgba: ImageData
  ): SamMaskPatch | null {
    if (!this.baseImageData || !this.previewImageData || !this.maskBuffer) {
      return null;
    }
    if (rgba.width !== this.width || rgba.height !== this.height) {
      return null;
    }
    if (bbox.width <= 0 || bbox.height <= 0) {
      return null;
    }
    if (objectAlpha.length !== bbox.width * bbox.height) {
      return null;
    }

    const hasPositive = this.samOps.some((patch) => patch.op === "add");
    if (meta.op === "add" && !hasPositive) {
      this.samIsolate = this.isMaskMostlyVisible();
    }

    const totalPixels = this.width * this.height;

    // Store the raw object alpha as the replayable patch.
    const cropped = new Uint8Array(objectAlpha.length);
    for (let i = 0; i < objectAlpha.length; i++) {
      const a = objectAlpha[i];
      cropped[i] = a <= 0 ? 0 : a >= 1 ? 255 : Math.round(a * 255);
    }

    const src = rgba.data;

    // Refined RGB (Blur-Fusion foreground) is only meaningful for `add`:
    // subtraction reveals previously hidden colors that must not be replaced.
    let patchRgb: Uint8ClampedArray | undefined;
    if (meta.op === "add") {
      if (
        !this.refinedRgbData ||
        this.refinedRgbData.length !== totalPixels * 4
      ) {
        this.refinedRgbData = new Uint8ClampedArray(this.baseImageData.data);
      }
      const refinedRgb = this.refinedRgbData;
      patchRgb = new Uint8ClampedArray(bbox.width * bbox.height * 3);
      for (let row = 0; row < bbox.height; row++) {
        const imgStart = ((bbox.y + row) * this.width + bbox.x) * 4;
        const patchStart = row * bbox.width * 3;
        for (let col = 0; col < bbox.width; col++) {
          const s = imgStart + col * 4;
          const d = patchStart + col * 3;
          refinedRgb[s] = src[s];
          refinedRgb[s + 1] = src[s + 1];
          refinedRgb[s + 2] = src[s + 2];
          patchRgb[d] = src[s];
          patchRgb[d + 1] = src[s + 1];
          patchRgb[d + 2] = src[s + 2];
        }
      }
    }

    // Authoritative combined alpha.
    if (!this.refinedSamAlpha || this.refinedSamAlpha.length !== totalPixels) {
      this.refinedSamAlpha = new Uint8Array(totalPixels);
    }
    for (let i = 0; i < totalPixels; i++) {
      this.refinedSamAlpha[i] = src[i * 4 + 3];
    }

    const patch: SamMaskPatch = {
      id: meta.id,
      op: meta.op,
      x: bbox.x,
      y: bbox.y,
      w: bbox.width,
      h: bbox.height,
      mask: cropped,
      rgb: patchRgb,
      logits: meta.logits,
      logitWidth: meta.logitWidth,
      logitHeight: meta.logitHeight,
      reshapedSize: meta.reshapedSize,
      padSize: meta.padSize,
    };

    this.samOps.push(patch);
    this.hasEdits = true;
    return patch;
  }

  /**
   * Replaces the authoritative combined SAM alpha with the result of refining
   * the accumulated mask once (per the multi-object pipeline). The RGB buffer
   * is intentionally left untouched: each object already received its own
   * Blur-Fusion pass inside its bbox.
   */
  public installSamCombinedAlpha(rgba: ImageData): boolean {
    if (!this.baseImageData || !this.previewImageData || !this.maskBuffer) {
      return false;
    }
    if (rgba.width !== this.width || rgba.height !== this.height) {
      return false;
    }

    const totalPixels = this.width * this.height;
    if (!this.refinedSamAlpha || this.refinedSamAlpha.length !== totalPixels) {
      this.refinedSamAlpha = new Uint8Array(totalPixels);
    }

    const src = rgba.data;
    for (let i = 0; i < totalPixels; i++) {
      this.refinedSamAlpha[i] = src[i * 4 + 3];
    }

    this.hasEdits = true;
    return true;
  }

  /** Drops the cached combined result so patches are re-merged from scratch. */
  public clearSamRefinement(): void {
    this.refinedSamAlpha = null;
  }

  /** True when the mask is still almost entirely visible. */
  private isMaskMostlyVisible(): boolean {
    if (!this.maskBuffer) return true;
    const total = this.width * this.height;
    if (total === 0) return true;

    let visible = 0;
    for (let p = 0; p < total; p++) {
      if (this.maskBuffer[p] > 127) visible++;
    }
    return visible / total > 0.995;
  }

  /** Applies every stored SAM patch to `target` in insertion order. */
  private applySamOperations(target: Uint8Array): void {
    const width = this.width;
    const isolate = this.samIsolate && this.samOps.some((op) => op.op === "add");

    // Isolation starts from a fully erased canvas; positive patches then define
    // exactly which objects stay visible.
    if (isolate) target.fill(0);

    for (const patch of this.samOps) {
      const { x, y, w, h, mask, op } = patch;

      for (let row = 0; row < h; row++) {
        const dstRow = (y + row) * width + x;
        const srcRow = row * w;

        if (op === "add") {
          for (let col = 0; col < w; col++) {
            const value = mask[srcRow + col];
            if (value === 0) continue;
            const idx = dstRow + col;
            if (value > target[idx]) target[idx] = value;
          }
        } else {
          for (let col = 0; col < w; col++) {
            const value = mask[srcRow + col];
            if (value === 0) continue;
            const idx = dstRow + col;
            // Matches the worker's multi-object rule: α = min(α, 1 - α_obj).
            const erased = 255 - value;
            if (erased < target[idx]) target[idx] = erased;
          }
        }
      }
    }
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

    // If SlimSAM already produced a refined combined alpha buffer via refine.worker.ts,
    // use it directly as the authoritative mask when no post-SAM wand edits override it.
    if (this.refinedSamAlpha && this.samOps.length > 0 && samples.length === 0) {
      newMask.set(this.refinedSamAlpha);
    } else {
      // Apply the point-prompted SlimSAM layer on top of the color selection.
      this.applySamOperations(newMask);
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

    // Compose final preview ImageData (preserve Blur-Fusion RGB except under manual restore brush)
    const rgbSrc = this.refinedRgbData || baseData;
    const manual = this.manualBrushMask;
    for (let p = 0; p < totalPixels; p++) {
      const p4 = p * 4;
      if (manual && manual[p] === 2) {
        previewData[p4] = baseData[p4];
        previewData[p4 + 1] = baseData[p4 + 1];
        previewData[p4 + 2] = baseData[p4 + 2];
      } else {
        previewData[p4] = rgbSrc[p4];
        previewData[p4 + 1] = rgbSrc[p4 + 1];
        previewData[p4 + 2] = rgbSrc[p4 + 2];
      }
      previewData[p4 + 3] = alphaMap[p];
    }

    this.hasEdits =
      samples.length > 0 ||
      Boolean(this.aiBaseMask) ||
      this.samOps.length > 0 ||
      Boolean(this.manualBrushMask && this.manualBrushMask.some((v) => v !== 0));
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
    this.refinedSamAlpha = null;
    this.refinedRgbData = null;
    this.samOps = [];
    this.samIsolate = false;
    this.previewImageData.data.set(this.baseImageData.data);
    this.hasEdits = false;
    this.needsDraw = true;
  }

  public getSnapshot(): BgRemovalSnapshot | null {
    if (!this.maskBuffer || !this.manualBrushMask) return null;
    return {
      mask: new Uint8Array(this.maskBuffer),
      manualMask: new Uint8Array(this.manualBrushMask),
      hasEdits: this.hasEdits,
      aiBaseMask: this.aiBaseMask ? new Uint8Array(this.aiBaseMask) : null,
      refinedSamAlpha: this.refinedSamAlpha ? new Uint8Array(this.refinedSamAlpha) : null,
      // Patch masks are immutable once created, so sharing references is safe.
      samOps: this.samOps.map((op) => ({ ...op })),
      samIsolate: this.samIsolate,
    };
  }

  public restoreSnapshot(snapshot: BgRemovalSnapshot): void {
    if (!this.baseImageData || !this.previewImageData) return;
    const totalPixels = this.width * this.height;
    if (!this.maskBuffer) this.maskBuffer = new Uint8Array(totalPixels);
    if (!this.manualBrushMask) this.manualBrushMask = new Uint8Array(totalPixels);

    this.maskBuffer.set(snapshot.mask);
    this.manualBrushMask.set(snapshot.manualMask);
    this.hasEdits = snapshot.hasEdits;
    this.aiBaseMask = snapshot.aiBaseMask ? new Uint8Array(snapshot.aiBaseMask) : null;
    this.refinedSamAlpha = snapshot.refinedSamAlpha
      ? new Uint8Array(snapshot.refinedSamAlpha)
      : null;
    this.samOps = snapshot.samOps.map((op) => ({ ...op }));
    this.samIsolate = snapshot.samIsolate ?? false;

    const baseData = this.baseImageData.data;

    // Rebuild the refined RGB layer from the immutable patches (each `add`
    // patch carries its own decontaminated RGB). This avoids storing a full
    // RGBA copy per history entry while keeping undo color-correct.
    const hasPatchRgb = this.samOps.some((op) => op.rgb);
    if (this.aiBaseMask || hasPatchRgb) {
      const rebuilt = new Uint8ClampedArray(baseData);
      for (const op of this.samOps) {
        if (!op.rgb) continue;
        for (let row = 0; row < op.h; row++) {
          const imgStart = ((op.y + row) * this.width + op.x) * 4;
          const patchStart = row * op.w * 3;
          for (let col = 0; col < op.w; col++) {
            const s = imgStart + col * 4;
            const d = patchStart + col * 3;
            rebuilt[s] = op.rgb[d];
            rebuilt[s + 1] = op.rgb[d + 1];
            rebuilt[s + 2] = op.rgb[d + 2];
          }
        }
      }
      this.refinedRgbData = rebuilt;
    } else {
      this.refinedRgbData = null;
    }

    const rgbSrc = this.refinedRgbData || baseData;
    const previewData = this.previewImageData.data;

    for (let p = 0; p < totalPixels; p++) {
      const p4 = p * 4;
      if (snapshot.manualMask[p] === 2) {
        previewData[p4] = baseData[p4];
        previewData[p4 + 1] = baseData[p4 + 1];
        previewData[p4 + 2] = baseData[p4 + 2];
      } else {
        previewData[p4] = rgbSrc[p4];
        previewData[p4 + 1] = rgbSrc[p4 + 1];
        previewData[p4 + 2] = rgbSrc[p4 + 2];
      }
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
