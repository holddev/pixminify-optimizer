/**
 * Steps 1–3 · Band detection, Fast Guided Filter RGB and alpha tightening.
 */

import type { GuidedOpts, Planes } from "./types";

/**
 * Window mean `(2r+1)²` with normalized borders. O(n), independent of `r`.
 *
 * Approximate cost: two separable sliding-window passes, O(w·h).
 */
export function boxMean(
  src: Float32Array,
  w: number,
  h: number,
  r: number
): Float32Array {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);

  // Horizontal sums.
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let i = 0; i <= Math.min(r, w - 1); i++) acc += src[row + i];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc;
      const add = x + 1 + r;
      if (add < w) acc += src[row + add];
      const rem = x - r;
      if (rem >= 0) acc -= src[row + rem];
    }
  }

  // Vertical sums (row-major access keeps it cache friendly).
  const col = new Float64Array(w);
  for (let y = 0; y <= Math.min(r, h - 1); y++) {
    for (let x = 0; x < w; x++) col[x] += tmp[y * w + x];
  }
  for (let y = 0; y < h; y++) {
    const cy = Math.min(y + r, h - 1) - Math.max(y - r, 0) + 1;
    for (let x = 0; x < w; x++) {
      const cx = Math.min(x + r, w - 1) - Math.max(x - r, 0) + 1;
      out[y * w + x] = col[x] / (cx * cy);
    }
    const add = y + 1 + r;
    if (add < h) for (let x = 0; x < w; x++) col[x] += tmp[add * w + x];
    const rem = y - r;
    if (rem >= 0) for (let x = 0; x < w; x++) col[x] -= tmp[rem * w + x];
  }
  return out;
}

function downsampleMean(
  src: Float32Array,
  w: number,
  h: number,
  s: number
): Float32Array {
  if (s === 1) return src;
  const lw = Math.ceil(w / s);
  const lh = Math.ceil(h / s);
  const out = new Float32Array(lw * lh);
  for (let ly = 0; ly < lh; ly++) {
    const y0 = ly * s;
    const y1 = Math.min(h, y0 + s);
    for (let lx = 0; lx < lw; lx++) {
      const x0 = lx * s;
      const x1 = Math.min(w, x0 + s);
      let acc = 0;
      for (let y = y0; y < y1; y++) {
        const row = y * w;
        for (let x = x0; x < x1; x++) acc += src[row + x];
      }
      out[ly * lw + lx] = acc / ((y1 - y0) * (x1 - x0));
    }
  }
  return out;
}

function upsampleBilinear(
  src: Float32Array,
  lw: number,
  lh: number,
  w: number,
  h: number,
  s: number
): Float32Array {
  if (s === 1) return src;
  const out = new Float32Array(w * h);
  const scale = 1 / s;
  for (let y = 0; y < h; y++) {
    let gy = (y + 0.5) * scale - 0.5;
    if (gy < 0) gy = 0;
    else if (gy > lh - 1) gy = lh - 1;
    const y0 = gy | 0;
    const y1 = Math.min(y0 + 1, lh - 1);
    const fy = gy - y0;
    const r0 = y0 * lw;
    const r1 = y1 * lw;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let gx = (x + 0.5) * scale - 0.5;
      if (gx < 0) gx = 0;
      else if (gx > lw - 1) gx = lw - 1;
      const x0 = gx | 0;
      const x1 = Math.min(x0 + 1, lw - 1);
      const fx = gx - x0;
      out[row + x] =
        (src[r0 + x0] * (1 - fx) + src[r0 + x1] * fx) * (1 - fy) +
        (src[r1 + x0] * (1 - fx) + src[r1 + x1] * fx) * fy;
    }
  }
  return out;
}

/**
 * Binary dilation by `r` using per-row/column prefix sums. O(n).
 */
function dilateBinary(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return src.slice();
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  const pre = new Int32Array(Math.max(w, h) + 1);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) pre[x + 1] = pre[x] + src[row + x];
    for (let x = 0; x < w; x++) {
      const a = Math.max(0, x - r);
      const b = Math.min(w - 1, x + r);
      tmp[row + x] = pre[b + 1] - pre[a] > 0 ? 1 : 0;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) pre[y + 1] = pre[y] + tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      const a = Math.max(0, y - r);
      const b = Math.min(h - 1, y + r);
      out[y * w + x] = pre[b + 1] - pre[a] > 0 ? 1 : 0;
    }
  }
  return out;
}

/**
 * Step 1. Returns Uint8Array(w·h): 1 = uncertain pixel to refine.
 * `{lo < α < hi}` dilated by `dilate` px (margin so the filter can move the edge).
 * Outside the band alpha is already 0 or 1. Cost: O(n).
 */
export function buildUncertainBand(
  alpha: Float32Array,
  w: number,
  h: number,
  lo = 0.02,
  hi = 0.98,
  dilate = 4
): Uint8Array {
  const u = new Uint8Array(w * h);
  for (let i = 0; i < u.length; i++) u[i] = alpha[i] > lo && alpha[i] < hi ? 1 : 0;
  return dilateBinary(u, w, h, dilate);
}

/**
 * Step 2. Snaps the alpha edge to the real photo contour using RGB as guide.
 * Local model `q = a·I + b` with `a = (Σ + ε·Id)⁻¹ · cov(I, p)` solved per pixel
 * (symmetric 3×3). Coefficients are computed at 1/s resolution and upsampled.
 *
 * Approximate cost: ~17 box filters at 1/s² resolution (≈ s² faster than full).
 * Lower ε follows color edges more (risk: internal edges); higher ε is smoother.
 */
export function fastGuidedFilterRGB(
  I: Planes,
  p: Float32Array,
  w: number,
  h: number,
  o: GuidedOpts = { radius: 8, eps: 2e-3, subsample: 4 }
): Float32Array {
  const radius = o.radius;
  const eps = o.eps;
  const s = Math.max(1, Math.round(o.subsample));
  const lw = Math.ceil(w / s);
  const lh = Math.ceil(h / s);
  const n = lw * lh;
  const r = Math.max(1, Math.round(radius / s));

  const Ir = downsampleMean(I.r, w, h, s);
  const Ig = downsampleMean(I.g, w, h, s);
  const Ib = downsampleMean(I.b, w, h, s);
  const P = downsampleMean(p, w, h, s);

  const bm = (a: Float32Array) => boxMean(a, lw, lh, r);
  const mul = (a: Float32Array, b: Float32Array) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = a[i] * b[i];
    return out;
  };

  const mr = bm(Ir);
  const mg = bm(Ig);
  const mb = bm(Ib);
  const mp = bm(P);
  const Crr = bm(mul(Ir, Ir));
  const Crg = bm(mul(Ir, Ig));
  const Crb = bm(mul(Ir, Ib));
  const Cgg = bm(mul(Ig, Ig));
  const Cgb = bm(mul(Ig, Ib));
  const Cbb = bm(mul(Ib, Ib));
  const Prp = bm(mul(Ir, P));
  const Pgp = bm(mul(Ig, P));
  const Pbp = bm(mul(Ib, P));

  const ar = new Float32Array(n);
  const ag = new Float32Array(n);
  const ab = new Float32Array(n);
  const off = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const rr = Crr[i] - mr[i] * mr[i] + eps;
    const rg = Crg[i] - mr[i] * mg[i];
    const rb = Crb[i] - mr[i] * mb[i];
    const gg = Cgg[i] - mg[i] * mg[i] + eps;
    const gb = Cgb[i] - mg[i] * mb[i];
    const bbv = Cbb[i] - mb[i] * mb[i] + eps;
    const cr = Prp[i] - mr[i] * mp[i];
    const cg = Pgp[i] - mg[i] * mp[i];
    const cb = Pbp[i] - mb[i] * mp[i];

    // Inverse of a symmetric 3×3 matrix via cofactors.
    const c00 = gg * bbv - gb * gb;
    const c01 = rb * gb - rg * bbv;
    const c02 = rg * gb - rb * gg;
    const c11 = rr * bbv - rb * rb;
    const c12 = rg * rb - rr * gb;
    const c22 = rr * gg - rg * rg;
    const invDet = 1 / (rr * c00 + rg * c01 + rb * c02);

    const a0 = (c00 * cr + c01 * cg + c02 * cb) * invDet;
    const a1 = (c01 * cr + c11 * cg + c12 * cb) * invDet;
    const a2 = (c02 * cr + c12 * cg + c22 * cb) * invDet;
    ar[i] = a0;
    ag[i] = a1;
    ab[i] = a2;
    off[i] = mp[i] - (a0 * mr[i] + a1 * mg[i] + a2 * mb[i]);
  }

  const Mar = upsampleBilinear(bm(ar), lw, lh, w, h, s);
  const Mag = upsampleBilinear(bm(ag), lw, lh, w, h, s);
  const Mab = upsampleBilinear(bm(ab), lw, lh, w, h, s);
  const Mb = upsampleBilinear(bm(off), lw, lh, w, h, s);

  const q = new Float32Array(w * h);
  for (let i = 0; i < q.length; i++) {
    const v = Mar[i] * I.r[i] + Mag[i] * I.g[i] + Mab[i] * I.b[i] + Mb[i];
    q[i] = v < 0 ? 0 : v > 1 ? 1 : v;
  }
  return q;
}

/**
 * Outside the band alpha is snapped to 0/1 (according to the initial alpha);
 * inside it uses the filtered value.
 */
export function restrictToBand(
  alpha0: Float32Array,
  filtered: Float32Array,
  band: Uint8Array
): Float32Array {
  const out = new Float32Array(alpha0.length);
  for (let i = 0; i < out.length; i++) {
    out[i] = band[i] ? filtered[i] : alpha0[i] >= 0.5 ? 1 : 0;
  }
  return out;
}

/**
 * Step 3a. `smoothstep(lo, hi, α)`: `α < lo → 0` (cuts the outer veil),
 * `α > hi → 1`. Default (0.2, 0.92); strong anti-halo (0.35, 0.92).
 * Moves the edge slightly inward. In-place; returns the same array.
 */
export function tightenAlpha(alpha: Float32Array, lo = 0.2, hi = 0.92): Float32Array {
  const span = hi - lo;
  const invSpan = span <= 1e-6 ? 0 : 1 / span;
  for (let i = 0; i < alpha.length; i++) {
    let t = (alpha[i] - lo) * invSpan;
    if (t <= 0) alpha[i] = 0;
    else if (t >= 1) alpha[i] = 1;
    else alpha[i] = t * t * (3 - 2 * t);
  }
  return alpha;
}

/**
 * Step 3b (optional). ~1 px soft erosion: `α' = lerp(α, min3×3(α), amount)`.
 * Useful when a thin light ring survives Blur-Fusion. Cost: O(n).
 */
export function shrinkAlphaSoft(
  alpha: Float32Array,
  w: number,
  h: number,
  amount = 0.5
): Float32Array {
  const tmp = new Float32Array(w * h);
  const mn = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      tmp[i] = Math.min(
        alpha[i],
        alpha[y * w + Math.max(0, x - 1)],
        alpha[y * w + Math.min(w - 1, x + 1)]
      );
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      mn[y * w + x] = Math.min(
        tmp[y * w + x],
        tmp[Math.max(0, y - 1) * w + x],
        tmp[Math.min(h - 1, y + 1) * w + x]
      );
    }
  }
  for (let i = 0; i < alpha.length; i++) {
    alpha[i] += (mn[i] - alpha[i]) * amount;
  }
  return alpha;
}
