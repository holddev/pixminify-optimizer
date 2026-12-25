/**
 * Steps 1–6 over a crop: band → guided filter → tighten → Blur-Fusion →
 * (optional hair) → RGBA.
 *
 * `alpha0` comes from step 0 (SAM or imgly) for the same `rect`. `timings` is
 * filled with `performance.now()` measurements per step when provided.
 */

import {
  mergeRefineParams,
  type HairStats,
  type RefineParamsOverride,
  type RefineTimings,
} from "../../refine.protocol";
import {
  buildUncertainBand,
  fastGuidedFilterRGB,
  restrictToBand,
  shrinkAlphaSoft,
  tightenAlpha,
} from "./filters";
import {
  blurFusionForeground,
  composeRGBA,
  refineAlphaColorLine,
} from "./foreground";
import { cropPlanes } from "./sampling";
import type { Rect } from "./types";

export interface CropRefineResult {
  /** Straight-alpha RGBA of the crop. */
  rgba: Uint8ClampedArray;
  /** Final float alpha of the crop. */
  alpha: Float32Array;
  w: number;
  h: number;
  /** Effectiveness of the optional hair pass (undefined when disabled). */
  hairStats?: HairStats;
}

/**
 * Runs the full refinement chain on one crop.
 *
 * Approximate cost: O(w·h) per step; Blur-Fusion dominates with ~14 box
 * filters (and runs twice when hair matting is enabled).
 */
export function refineAlphaCrop(
  rgbaOriginal: Uint8ClampedArray | Uint8Array,
  W: number,
  rect: Rect,
  alpha0: Float32Array,
  params: RefineParamsOverride = {},
  timings?: RefineTimings
): CropRefineResult {
  const P = mergeRefineParams(params);
  const w = rect.x1 - rect.x0;
  const h = rect.y1 - rect.y0;
  const I = cropPlanes(rgbaOriginal, W, rect);

  // 1 · Uncertain band.
  let t = performance.now();
  const band = buildUncertainBand(
    alpha0,
    w,
    h,
    P.band.lo,
    P.band.hi,
    P.band.dilate
  );
  if (timings) timings.bandMs += performance.now() - t;

  // 2 · Guided filter guided by the real photo colors, restricted to the band.
  t = performance.now();
  let a = restrictToBand(
    alpha0,
    fastGuidedFilterRGB(I, alpha0, w, h, P.guided),
    band
  );
  if (timings) timings.guidedFilterMs += performance.now() - t;

  // 3 · Tighten (anti-veil) and optional soft shrink.
  t = performance.now();
  if (P.tighten) tightenAlpha(a, P.tighten.lo, P.tighten.hi);
  if (P.shrink > 0) shrinkAlphaSoft(a, w, h, P.shrink);
  if (timings) timings.smoothstepMs += performance.now() - t;

  // 4 · Foreground/background color estimation.
  t = performance.now();
  let fb = blurFusionForeground(I, a, w, h, P.fusion.rLarge, P.fusion.rSmall);
  if (timings) timings.blurFusionMs += performance.now() - t;

  // 6 · Optional hair/fur matting from the color line, then a small guided
  // smoothing and a final Fusion pass with the updated alpha.
  let hairStats: HairStats | undefined;
  if (P.hair.enabled) {
    t = performance.now();
    const hairBand = buildUncertainBand(a, w, h, 0.005, 0.995, P.hair.dilate);
    const beforeHair = new Float32Array(a);
    const estimated = refineAlphaColorLine(I, fb.F, fb.B, a, hairBand, P.hair.opts);
    const smoothed = fastGuidedFilterRGB(I, estimated, w, h, P.hair.guided);
    for (let i = 0; i < a.length; i++) {
      if (hairBand[i]) a[i] = smoothed[i];
    }
    fb = blurFusionForeground(I, a, w, h, P.fusion.rLarge, P.fusion.rSmall);

    let bandPixels = 0;
    let changedPixels = 0;
    let deltaSum = 0;
    for (let i = 0; i < a.length; i++) {
      if (!hairBand[i]) continue;
      bandPixels++;
      const delta = Math.abs(a[i] - beforeHair[i]);
      if (delta > 0.01) {
        changedPixels++;
        deltaSum += delta;
      }
    }
    hairStats = {
      bandPixels,
      changedPixels,
      meanDelta: changedPixels > 0 ? deltaSum / changedPixels : 0,
    };

    if (timings) timings.hairMattingMs += performance.now() - t;
  }

  // 5 · Final RGBA of the crop with decontaminated foreground color.
  t = performance.now();
  const rgba = composeRGBA(I, fb.F, a, w, h);
  if (timings) timings.composeMs += performance.now() - t;

  return { rgba, alpha: a, w, h, hairStats };
}
