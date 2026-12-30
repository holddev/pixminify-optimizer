/**
 * Shared primitives for the edge-refinement algorithms.
 *
 * Conventions:
 *  - Straight (non-premultiplied) alpha; RGB always comes from the ORIGINAL image.
 *  - Float planes in 0..1; functions operate on a `w×h` crop.
 *  - `Rect` is half-open: `x1` / `y1` are EXCLUSIVE.
 */

import type { GuidedParams, HairOpts } from "../../refine.protocol";

/** Half-open image rectangle (`x1`, `y1` exclusive). */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Float RGB planes of a crop, each `w*h` long. */
export interface Planes {
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

/**
 * Size of the image after resizing for SAM (long side = 1024) and BEFORE
 * padding. `logitW` / `logitH` / `padSize` default to 256 / 256 / 1024.
 */
export interface SamGeom {
  reshapedW: number;
  reshapedH: number;
  logitW?: number;
  logitH?: number;
  padSize?: number;
}

export type GuidedOpts = GuidedParams;
export type { HairOpts };

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
