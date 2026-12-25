/**
 * Pipeline orchestration for `refine.worker.ts`.
 *
 * SAM:   logits → bbox → alpha (bilinear + sigmoid) → [combine with base]
 *        → band → guided → tighten → Blur-Fusion → [hair] → RGBA
 * imgly: alpha → bbox → [restrict to modified bbox] → resize
 *        → band → guided → tighten → Blur-Fusion → [hair] → RGBA
 *
 * Objects are combined in float alpha BEFORE the refinement steps and refined
 * once: `add` → `max(acc, obj)`, `subtract` → `min(acc, 1 - obj)`.
 */

import {
  createEmptyTimings,
  mergeRefineParams,
  type HairStats,
  type RefineBBox,
  type RefineJobMessage,
  type RefineParams,
  type RefineTimings,
} from "../refine.protocol";
import {
  alphaBBox,
  clampRect,
  intersectRects,
  projectRect,
  resizeAlphaBilinear,
  samBBoxFromLogits,
  samLogitsToAlpha,
} from "./algorithms/sampling";
import { refineAlphaCrop } from "./algorithms/refineCrop";
import type { Rect, SamGeom } from "./algorithms/types";

export { mergeRefineParams };

export interface PipelineRunResult {
  rgba: ImageData;
  bbox: RefineBBox;
  timings: RefineTimings;
  /** SAM only: raw object alpha (bbox-sized) before combination/refinement. */
  objectAlpha?: Float32Array;
  /** Effectiveness of the optional hair pass. */
  hairStats?: HairStats;
}

export type YieldCheck = () => Promise<boolean>;

function toRect(box: RefineBBox): Rect {
  return {
    x0: box.x,
    y0: box.y,
    x1: box.x + box.width,
    y1: box.y + box.height,
  };
}

function fromRect(rect: Rect): RefineBBox {
  return {
    x: rect.x0,
    y: rect.y0,
    width: rect.x1 - rect.x0,
    height: rect.y1 - rect.y0,
  };
}

function isEmptyRect(rect: Rect): boolean {
  return rect.x1 <= rect.x0 || rect.y1 <= rect.y0;
}

function computeSamGeom(
  imageW: number,
  imageH: number,
  params: RefineParams
): SamGeom {
  let reshapedW: number;
  let reshapedH: number;
  if (
    params.reshapedSize &&
    params.reshapedSize[0] > 0 &&
    params.reshapedSize[1] > 0
  ) {
    reshapedH = params.reshapedSize[0];
    reshapedW = params.reshapedSize[1];
  } else {
    const scale = params.padSize / Math.max(1, imageW, imageH);
    reshapedW = imageW * scale;
    reshapedH = imageH * scale;
  }
  return {
    reshapedW,
    reshapedH,
    logitW: params.logitWidth,
    logitH: params.logitHeight,
    padSize: params.padSize,
  };
}

/**
 * Copies the original RGBA and replaces alpha inside `rect` with the refined
 * crop. Outside `rect` alpha comes from `baseAlpha` (or 0), which is what keeps
 * the combined SAM pass restricted to the object that changed.
 */
function composeFullImage(
  srcRgba: Uint8ClampedArray,
  imageW: number,
  imageH: number,
  rect: Rect,
  cropRgba: Uint8ClampedArray,
  baseAlpha: Float32Array | null
): ImageData {
  const out = new Uint8ClampedArray(srcRgba);
  const total = imageW * imageH;

  for (let i = 0; i < total; i++) {
    const a = baseAlpha ? baseAlpha[i] : 0;
    out[i * 4 + 3] = a <= 0 ? 0 : a >= 1 ? 255 : Math.round(a * 255);
  }

  if (!isEmptyRect(rect)) {
    const rw = rect.x1 - rect.x0;
    for (let y = rect.y0; y < rect.y1; y++) {
      let src = y * imageW + rect.x0;
      let dst = (y - rect.y0) * rw;
      for (let x = rect.x0; x < rect.x1; x++, src++, dst++) {
        const s = dst * 4;
        const d = src * 4;
        out[d] = cropRgba[s];
        out[d + 1] = cropRgba[s + 1];
        out[d + 2] = cropRgba[s + 2];
        out[d + 3] = cropRgba[s + 3];
      }
    }
  }

  return new ImageData(out as Uint8ClampedArray<ArrayBuffer>, imageW, imageH);
}

function baseOrDefault(
  baseAlpha: Float32Array | undefined,
  totalPixels: number,
  combineOp: "replace" | "add" | "subtract"
): Float32Array {
  if (baseAlpha && baseAlpha.length === totalPixels) {
    return new Float32Array(baseAlpha);
  }
  const out = new Float32Array(totalPixels);
  if (combineOp === "subtract") out.fill(1);
  return out;
}

/**
 * Executes the SAM refinement pipeline.
 *
 * Approximate cost (full pipeline over a bbox of B pixels):
 *   O(B) sampling + O(B) guided filter + O(B) Blur-Fusion + O(W·H) composition.
 */
export async function runSamPipeline(
  job: RefineJobMessage,
  params: RefineParams,
  shouldAbort: YieldCheck
): Promise<PipelineRunResult | null> {
  const timings = createEmptyTimings();
  const jobStart = performance.now();

  const { imageData, maskBuffer } = job;
  const imageW = imageData.width;
  const imageH = imageData.height;
  const totalPixels = imageW * imageH;
  const srcRgba = imageData.data;

  const logits =
    maskBuffer instanceof Float32Array
      ? maskBuffer
      : new Float32Array(
          maskBuffer.buffer,
          maskBuffer.byteOffset,
          maskBuffer.byteLength / 4
        );

  const geom = computeSamGeom(imageW, imageH, params);

  // Step 0: detect the object bbox and sample the logits inside it.
  let t0 = performance.now();
  const rect = samBBoxFromLogits(
    logits,
    imageW,
    imageH,
    geom,
    params.bboxMargin,
    params.bboxLogitThreshold
  );

  if (!rect) {
    const base = params.combineOp
      ? baseOrDefault(params.baseAlpha, totalPixels, params.combineOp)
      : null;
    const rgba = composeFullImage(
      srcRgba,
      imageW,
      imageH,
      { x0: 0, y0: 0, x1: 0, y1: 0 },
      new Uint8ClampedArray(0),
      base
    );
    timings.upscaleMs = performance.now() - t0;
    timings.totalMs = performance.now() - jobStart;
    return {
      rgba,
      bbox: { x: 0, y: 0, width: 0, height: 0 },
      timings,
      objectAlpha: new Float32Array(0),
    };
  }

  const rectW = rect.x1 - rect.x0;
  const rectH = rect.y1 - rect.y0;
  const objectAlpha = samLogitsToAlpha(
    logits,
    imageW,
    imageH,
    geom,
    rect,
    params.gain
  );
  timings.upscaleMs = performance.now() - t0;

  // Keep the raw object alpha for patch replay (it is about to be mutated).
  const objectAlphaCopy = new Float32Array(objectAlpha);

  // Combine in float BEFORE the refinement steps, then refine once.
  let alpha0 = objectAlpha;
  let composedBase: Float32Array | null = null;
  if (params.combineOp) {
    const tc = performance.now();
    composedBase = baseOrDefault(params.baseAlpha, totalPixels, params.combineOp);
    for (let row = 0; row < rectH; row++) {
      const imgRow = (rect.y0 + row) * imageW + rect.x0;
      const localRow = row * rectW;
      for (let col = 0; col < rectW; col++) {
        const idx = imgRow + col;
        const obj = objectAlpha[localRow + col];
        let merged: number;
        if (params.combineOp === "add") {
          merged = Math.max(composedBase[idx], obj);
        } else if (params.combineOp === "subtract") {
          merged = Math.min(composedBase[idx], 1 - obj);
        } else {
          merged = obj;
        }
        composedBase[idx] = merged;
        alpha0[localRow + col] = merged;
      }
    }
    timings.combineMs = performance.now() - tc;
  }

  if (await shouldAbort()) return null;

  // Steps 1–6: band → guided → tighten → Blur-Fusion → [hair] → crop RGBA.
  const refined = refineAlphaCrop(
    srcRgba,
    imageW,
    rect,
    alpha0,
    params,
    timings
  );

  if (await shouldAbort()) return null;

  // Step 5 (full image): refined crop inside the bbox, base preserved outside.
  t0 = performance.now();
  const rgba = composeFullImage(
    srcRgba,
    imageW,
    imageH,
    rect,
    refined.rgba,
    composedBase
  );
  timings.composeMs += performance.now() - t0;
  timings.totalMs = performance.now() - jobStart;

  return {
    rgba,
    bbox: fromRect(rect),
    timings,
    objectAlpha: objectAlphaCopy,
    hairStats: refined.hairStats,
  };
}

/**
 * Executes the imgly (precomputed alpha) refinement pipeline.
 *
 * Approximate cost: O(W·H) resize + O(B) refinement + O(W·H) composition.
 */
export async function runImglyPipeline(
  job: RefineJobMessage,
  params: RefineParams,
  shouldAbort: YieldCheck
): Promise<PipelineRunResult | null> {
  const timings = createEmptyTimings();
  const jobStart = performance.now();

  const { imageData, maskBuffer } = job;
  const imageW = imageData.width;
  const imageH = imageData.height;
  const srcRgba = imageData.data;

  const maskW = job.maskWidth ?? imageW;
  const maskH = job.maskHeight ?? imageH;
  const alphaU8 =
    maskBuffer instanceof Uint8Array
      ? maskBuffer
      : new Uint8Array(
          maskBuffer.buffer,
          maskBuffer.byteOffset,
          maskBuffer.byteLength
        );

  // Step 0: active bbox of the mask, projected to image space.
  let t0 = performance.now();
  const maskRect = alphaBBox(alphaU8, maskW, maskH, 3);

  if (!maskRect) {
    const base = params.bboxOverride
      ? resizeAlphaBilinear(alphaU8, maskW, maskH, imageW, imageH, {
          x0: 0,
          y0: 0,
          x1: imageW,
          y1: imageH,
        })
      : null;
    const rgba = composeFullImage(
      srcRgba,
      imageW,
      imageH,
      { x0: 0, y0: 0, x1: 0, y1: 0 },
      new Uint8ClampedArray(0),
      base
    );
    timings.upscaleMs = performance.now() - t0;
    timings.totalMs = performance.now() - jobStart;
    return { rgba, bbox: { x: 0, y: 0, width: 0, height: 0 }, timings };
  }

  const projected = projectRect(maskRect, maskW, maskH, imageW, imageH, params.bboxMargin);
  const override = params.bboxOverride
    ? clampRect(toRect(params.bboxOverride), imageW, imageH)
    : null;

  let rect = override ? intersectRects(projected, override) : projected;
  if (override && isEmptyRect(rect)) rect = projected;

  // When restricted, preserve alpha outside the refined box verbatim.
  const baseAlpha = override
    ? resizeAlphaBilinear(alphaU8, maskW, maskH, imageW, imageH, {
        x0: 0,
        y0: 0,
        x1: imageW,
        y1: imageH,
      })
    : null;

  const alpha0 = resizeAlphaBilinear(alphaU8, maskW, maskH, imageW, imageH, rect);
  timings.upscaleMs = performance.now() - t0;
  if (await shouldAbort()) return null;

  const refined = refineAlphaCrop(srcRgba, imageW, rect, alpha0, params, timings);
  if (await shouldAbort()) return null;

  t0 = performance.now();
  const rgba = composeFullImage(
    srcRgba,
    imageW,
    imageH,
    rect,
    refined.rgba,
    baseAlpha
  );
  timings.composeMs += performance.now() - t0;
  timings.totalMs = performance.now() - jobStart;

  return {
    rgba,
    bbox: fromRect(rect),
    timings,
    hairStats: refined.hairStats,
  };
}
