/**
 * Steps 4–6 · Foreground color estimation (Blur-Fusion), optional hair
 * matting from the color line, and final RGBA composition.
 *
 * Reference: Forte & Pitié 2021, "Approximate Fast Foreground Colour
 * Estimation".
 */

import { boxMean } from "./filters";
import { clamp01, smoothstep, type HairOpts, type Planes } from "./types";

function blurFusionPass(
  I: Planes,
  F: Planes,
  B: Planes,
  a: Float32Array,
  w: number,
  h: number,
  r: number
): { F: Planes; B: Planes } {
  const n = w * h;
  const ba = boxMean(a, w, h, r);
  const oneMinusA = new Float32Array(n);
  for (let i = 0; i < n; i++) oneMinusA[i] = 1 - a[i];

  const chan = (Fc: Float32Array, Bc: Float32Array, Ic: Float32Array) => {
    const fa = new Float32Array(n);
    const b1a = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      fa[i] = Fc[i] * a[i];
      b1a[i] = Bc[i] * oneMinusA[i];
    }
    const mfa = boxMean(fa, w, h, r);
    const mb1a = boxMean(b1a, w, h, r);
    const fo = new Float32Array(n);
    const bo = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const bF = mfa[i] / (ba[i] + 1e-5);
      const bB = mb1a[i] / (1 - ba[i] + 1e-5);
      fo[i] = clamp01(
        bF + a[i] * (Ic[i] - a[i] * bF - (1 - a[i]) * bB)
      );
      bo[i] = bB;
    }
    return { fo, bo };
  };

  const cr = chan(F.r, B.r, I.r);
  const cg = chan(F.g, B.g, I.g);
  const cb = chan(F.b, B.b, I.b);
  return {
    F: { r: cr.fo, g: cg.fo, b: cb.fo },
    B: { r: cr.bo, g: cg.bo, b: cb.bo },
  };
}

/**
 * Step 4. Estimates the object color F (unmixed from the background) and the
 * background B per pixel, given the FINAL alpha. Solves `I = α·F + (1-α)·B`.
 * Two passes: large radius (default 45) then small (default 3). This is what
 * removes green/white/yellow color halos on the edge.
 *
 * Input `I` must be the RGB of the ORIGINAL image (never an alpha-composited
 * crop). Approximate cost: 14 full-resolution box filters over the crop.
 */
export function blurFusionForeground(
  I: Planes,
  alpha: Float32Array,
  w: number,
  h: number,
  rLarge = 45,
  rSmall = 3
): { F: Planes; B: Planes } {
  const p1 = blurFusionPass(I, I, I, alpha, w, h, rLarge);
  return blurFusionPass(I, p1.F, p1.B, alpha, w, h, rSmall);
}

/**
 * Step 6 (optional). With F and B estimated, invert `I = αF + (1-α)B` by
 * projecting I onto the B→F segment:
 *   α_est = ((I-B)·(F-B)) / |F-B|²
 * Only accepted where reliable: F and B differ enough (`|F-B|² > minColorDist2`,
 * default 0.03) and the pixel is close to that line (`residual < maxResidual`,
 * default 0.12). Elsewhere (e.g. white hair over white background) the current
 * alpha is kept. Only acts inside `band`.
 *
 * Cheap O(n) alternative to closed-form/KNN matting; it recovers strands whose
 * color differs from the background. Smooth afterwards with a small guided
 * filter for best results.
 */
export function refineAlphaColorLine(
  I: Planes,
  F: Planes,
  B: Planes,
  alpha: Float32Array,
  band: Uint8Array,
  o: HairOpts = {}
): Float32Array {
  const strength = o.strength ?? 1;
  const minD2 = o.minColorDist2 ?? 0.03;
  const maxRes = o.maxResidual ?? 0.12;
  const out = alpha.slice();

  for (let i = 0; i < out.length; i++) {
    if (!band[i]) continue;
    const dr = F.r[i] - B.r[i];
    const dg = F.g[i] - B.g[i];
    const db = F.b[i] - B.b[i];
    const d2 = dr * dr + dg * dg + db * db;
    if (d2 <= minD2) continue;

    const ir = I.r[i] - B.r[i];
    const ig = I.g[i] - B.g[i];
    const ib = I.b[i] - B.b[i];
    const aEst = clamp01((ir * dr + ig * dg + ib * db) / d2);

    const er = I.r[i] - (B.r[i] + aEst * dr);
    const eg = I.g[i] - (B.g[i] + aEst * dg);
    const eb = I.b[i] - (B.b[i] + aEst * db);
    const res = Math.sqrt(er * er + eg * eg + eb * eb);

    const conf =
      smoothstep(minD2, 3 * minD2, d2) *
      (1 - smoothstep(maxRes * 0.5, maxRes, res)) *
      strength;
    out[i] = alpha[i] + (aEst - alpha[i]) * conf;
  }
  return out;
}

/**
 * Step 5. Straight-alpha RGBA of the crop: uses F where the pixel is not fully
 * opaque and the original color where α≈1 (F≈I there, so no seam).
 *
 * Export via `ImageData → OffscreenCanvas.convertToBlob` (PNG). Do not round-trip
 * the result through drawImage+getImageData: the browser premultiplies and loses
 * color precision at low alpha.
 */
export function composeRGBA(
  I: Planes,
  F: Planes,
  alpha: Float32Array,
  w: number,
  h: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0, o = 0; i < w * h; i++, o += 4) {
    const useF = alpha[i] < 0.999;
    out[o] = Math.round((useF ? F.r[i] : I.r[i]) * 255);
    out[o + 1] = Math.round((useF ? F.g[i] : I.g[i]) * 255);
    out[o + 2] = Math.round((useF ? F.b[i] : I.b[i]) * 255);
    out[o + 3] = Math.round(clamp01(alpha[i]) * 255);
  }
  return out;
}
