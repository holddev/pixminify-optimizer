/**
 * Step 0 · Initial alpha + geometry helpers.
 *
 * SAM: unthresholded logits → bilinear sampling (unpadding the 1024 square)
 *      → sigmoid. Interpolating LOGITS (not a binary mask) and applying the
 *      sigmoid afterwards is what produces soft edges.
 * imgly: Uint8 alpha → bilinear resize to the target crop (only when sizes differ).
 */

import type { Planes, Rect, SamGeom } from "./types";

const DEFAULT_LOGIT = 256;
const DEFAULT_PAD = 1024;

interface AxisTable {
  i0: Int32Array;
  i1: Int32Array;
  f: Float32Array;
}

function axisTable(
  start: number,
  end: number,
  map: (i: number) => number,
  maxIdx: number
): AxisTable {
  const n = end - start;
  const i0 = new Int32Array(n);
  const i1 = new Int32Array(n);
  const f = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    let s = map(start + k);
    if (s < 0) s = 0;
    else if (s > maxIdx) s = maxIdx;
    const a = Math.floor(s);
    i0[k] = a;
    i1[k] = Math.min(a + 1, maxIdx);
    f[k] = s - a;
  }
  return { i0, i1, f };
}

/** Valid logit grid dimensions (unpadded) for the resized image. */
function validLogitDims(geom: SamGeom): {
  vw: number;
  vh: number;
  logitW: number;
  logitH: number;
  padSize: number;
} {
  const logitW = geom.logitW ?? DEFAULT_LOGIT;
  const logitH = geom.logitH ?? DEFAULT_LOGIT;
  const padSize = geom.padSize ?? DEFAULT_PAD;
  return {
    vw: Math.min(logitW, Math.max(1, Math.ceil((geom.reshapedW / padSize) * logitW))),
    vh: Math.min(logitH, Math.max(1, Math.ceil((geom.reshapedH / padSize) * logitH))),
    logitW,
    logitH,
    padSize,
  };
}

/**
 * Step 0 (SAM). Unthresholded logits → float alpha of the `rect` crop of the
 * original image. The padding region is never sampled (clamped to valid area).
 *
 * Approximate cost: O(w·h), one `exp` per pixel.
 * Returns Float32Array(w·h) with alpha in 0..1.
 */
export function samLogitsToAlpha(
  logits: Float32Array,
  origW: number,
  origH: number,
  geom: SamGeom,
  rect: Rect,
  gain = 1
): Float32Array {
  const { vw, vh, logitW, logitH, padSize } = validLogitDims(geom);
  const sx = geom.reshapedW / Math.max(1, origW);
  const sy = geom.reshapedH / Math.max(1, origH);
  const kx = logitW / padSize;
  const ky = logitH / padSize;

  const tx = axisTable(rect.x0, rect.x1, (x) => (x + 0.5) * sx * kx - 0.5, vw - 1);
  const ty = axisTable(rect.y0, rect.y1, (y) => (y + 0.5) * sy * ky - 0.5, vh - 1);

  const w = rect.x1 - rect.x0;
  const h = rect.y1 - rect.y0;
  const out = new Float32Array(w * h);
  const invTemp = gain;

  for (let y = 0; y < h; y++) {
    const r0 = ty.i0[y] * logitW;
    const r1 = ty.i1[y] * logitW;
    const fy = ty.f[y];
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const a = tx.i0[x];
      const b = tx.i1[x];
      const fx = tx.f[x];
      const top = logits[r0 + a] * (1 - fx) + logits[r0 + b] * fx;
      const bot = logits[r1 + a] * (1 - fx) + logits[r1 + b] * fx;
      const v = top * (1 - fy) + bot * fy;
      out[row + x] = 1 / (1 + Math.exp(-v * invTemp));
    }
  }
  return out;
}

/**
 * Object bounding box from the logits (original-image coordinates, with
 * margin). Returns `null` when the mask is empty.
 *
 * Approximate cost: O(vw·vh) (≤ 65,536 logits).
 */
export function samBBoxFromLogits(
  logits: Float32Array,
  origW: number,
  origH: number,
  geom: SamGeom,
  margin = 24,
  thr = 0
): Rect | null {
  const { vw, vh, logitW, logitH, padSize } = validLogitDims(geom);

  let minX = 1e9;
  let minY = 1e9;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < vh; y++) {
    const row = y * logitW;
    for (let x = 0; x < vw; x++) {
      if (logits[row + x] > thr) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;

  const sx = geom.reshapedW / Math.max(1, origW);
  const sy = geom.reshapedH / Math.max(1, origH);
  const kx = padSize / logitW;
  const ky = padSize / logitH;
  return {
    x0: Math.max(0, Math.floor((minX * kx) / sx) - margin),
    y0: Math.max(0, Math.floor((minY * ky) / sy) - margin),
    x1: Math.min(origW, Math.ceil(((maxX + 1) * kx) / sx) + margin),
    y1: Math.min(origH, Math.ceil(((maxY + 1) * ky) / sy) + margin),
  };
}

/**
 * Step 0 (imgly). Uint8 alpha (srcW×srcH) → float alpha of the `rect` crop in
 * dstW×dstH coordinates. When the sizes match this is a plain 0..1 conversion.
 *
 * Approximate cost: O(w·h).
 */
export function resizeAlphaBilinear(
  src: Uint8Array | Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  rect: Rect
): Float32Array {
  const w = rect.x1 - rect.x0;
  const h = rect.y1 - rect.y0;
  const inv = 1 / 255;

  if (srcW === dstW && srcH === dstH) {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      let s = (rect.y0 + y) * srcW + rect.x0;
      const d = y * w;
      for (let x = 0; x < w; x++, s++) out[d + x] = src[s] * inv;
    }
    return out;
  }

  const kx = srcW / dstW;
  const ky = srcH / dstH;
  const tx = axisTable(rect.x0, rect.x1, (x) => (x + 0.5) * kx - 0.5, srcW - 1);
  const ty = axisTable(rect.y0, rect.y1, (y) => (y + 0.5) * ky - 0.5, srcH - 1);

  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const r0 = ty.i0[y] * srcW;
    const r1 = ty.i1[y] * srcW;
    const fy = ty.f[y];
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const a = tx.i0[x];
      const b = tx.i1[x];
      const fx = tx.f[x];
      const top = src[r0 + a] * (1 - fx) + src[r0 + b] * fx;
      const bot = src[r1 + a] * (1 - fx) + src[r1 + b] * fx;
      out[row + x] = (top * (1 - fy) + bot * fy) * inv;
    }
  }
  return out;
}

/**
 * RGBA Uint8 of the ORIGINAL image → float RGB planes of the crop.
 *
 * Approximate cost: O(w·h) (three divisions per pixel, or one multiply).
 */
export function cropPlanes(
  rgba: Uint8ClampedArray | Uint8Array,
  W: number,
  rect: Rect
): Planes {
  const w = rect.x1 - rect.x0;
  const h = rect.y1 - rect.y0;
  const r = new Float32Array(w * h);
  const g = new Float32Array(w * h);
  const b = new Float32Array(w * h);
  const inv = 1 / 255;

  for (let y = 0; y < h; y++) {
    let s = ((rect.y0 + y) * W + rect.x0) * 4;
    let d = y * w;
    for (let x = 0; x < w; x++, s += 4, d++) {
      r[d] = rgba[s] * inv;
      g[d] = rgba[s + 1] * inv;
      b[d] = rgba[s + 2] * inv;
    }
  }
  return { r, g, b };
}

// ── Rect utilities (half-open) ────────────────────────────────

/** Tight box around pixels above `threshold`, or `null` when empty. */
export function alphaBBox(
  alpha: Uint8Array | Uint8ClampedArray | Float32Array,
  w: number,
  h: number,
  threshold: number
): Rect | null {
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (alpha[row + x] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x0: minX, y0: minY, x1: maxX + 1, y1: maxY + 1 };
}

export function clampRect(rect: Rect, w: number, h: number): Rect {
  const x0 = Math.min(w, Math.max(0, Math.round(rect.x0)));
  const y0 = Math.min(h, Math.max(0, Math.round(rect.y0)));
  const x1 = Math.min(w, Math.max(x0, Math.round(rect.x1)));
  const y1 = Math.min(h, Math.max(y0, Math.round(rect.y1)));
  return { x0, y0, x1, y1 };
}

export function intersectRects(a: Rect, b: Rect): Rect {
  return {
    x0: Math.max(a.x0, b.x0),
    y0: Math.max(a.y0, b.y0),
    x1: Math.min(a.x1, b.x1),
    y1: Math.min(a.y1, b.y1),
  };
}

/** Maps a mask-space box to image space and pads by `margin`. */
export function projectRect(
  rect: Rect,
  maskW: number,
  maskH: number,
  imageW: number,
  imageH: number,
  margin: number
): Rect {
  const sx = imageW / Math.max(1, maskW);
  const sy = imageH / Math.max(1, maskH);
  return clampRect(
    {
      x0: Math.floor(rect.x0 * sx) - margin,
      y0: Math.floor(rect.y0 * sy) - margin,
      x1: Math.ceil(rect.x1 * sx) + margin,
      y1: Math.ceil(rect.y1 * sy) + margin,
    },
    imageW,
    imageH
  );
}
