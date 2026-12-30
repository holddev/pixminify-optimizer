/**
 * Typed protocol and default parameter configuration for PixMinify's
 * off-main-thread edge refinement Web Worker (`refine.worker.ts`).
 *
 * Supports two mask sources:
 *   - `'sam'`   : Raw Float32Array logits from SlimSAM-77 (unthresholded).
 *   - `'imgly'` : Uint8Array alpha channel [0..255] from @imgly/background-removal.
 *
 * All refinement math works on straight (non-premultiplied) alpha and the RGB
 * of the original image. See `src/workers/refine/algorithms/` for the steps.
 */

export type RefineSource = "sam" | "imgly";

export type CombineOp = "replace" | "add" | "subtract";

export interface RefineBBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ── Algorithm parameter groups ────────────────────────────────

/** Edge band: `lo < α < hi`, dilated by `dilate` px. */
export interface BandParams {
  lo: number;
  hi: number;
  dilate: number;
}

/** Fast Guided Filter RGB (He & Sun 2015). */
export interface GuidedParams {
  /** Window radius in real pixels. */
  radius: number;
  /** Regularization ε for normalized [0..1] RGB covariance. */
  eps: number;
  /** Subsampling factor `s` (coefficients computed at 1/s, then upsampled). */
  subsample: number;
}

/** Anti-veil smoothstep applied to the filtered alpha. */
export interface TightenParams {
  lo: number;
  hi: number;
}

/** Blur-Fusion foreground/background estimation radii (Forte & Pitié 2021). */
export interface FusionParams {
  rLarge: number;
  rSmall: number;
}

/** Optional hair/fur matting from the foreground/background color line. */
export interface HairOpts {
  /** Blend factor between current alpha and the estimated matte (0..1). */
  strength?: number;
  /** Minimum squared |F - B| to trust the color line. */
  minColorDist2?: number;
  /** Maximum distance from the color line to accept the estimate. */
  maxResidual?: number;
}

export interface HairParams {
  enabled: boolean;
  /** Extra band dilation used to look for thin strands. */
  dilate: number;
  opts: HairOpts;
  /** Small guided filter used to smooth the matte. */
  guided: GuidedParams;
}

export interface RefineParams {
  // ── SAM logits sampling ──
  /** Width of the raw SAM logit grid (default 256). */
  logitWidth: number;
  /** Height of the raw SAM logit grid (default 256). */
  logitHeight: number;
  /** Square padded input size used by SAM's vision encoder (default 1024). */
  padSize: number;
  /** Non-padded resized input dimensions `[height, width]` inside the 1024 square. */
  reshapedSize?: [number, number];
  /** Logit threshold used to detect the object bbox (0 ≈ p = 0.5). */
  bboxLogitThreshold: number;
  /** Margin in full-resolution pixels added around the detected object bbox. */
  bboxMargin: number;
  /** Sigmoid gain: > 1 hardens the transition, 1 is the natural sigmoid. */
  gain: number;

  // ── Refinement steps ──
  band: BandParams;
  guided: GuidedParams;
  /** `null` disables the anti-veil smoothstep (useful on already-refined masks). */
  tighten: TightenParams | null;
  /** Optional ~1 px soft erosion amount (0 = off). */
  shrink: number;
  fusion: FusionParams;
  hair: HairParams;

  // ── Multi-object combination ──
  /** Combination operation against `baseAlpha` before refinement. */
  combineOp?: CombineOp;
  /**
   * Full-image Float32 alpha `[0..1]` used as the accumulation base. The object
   * alpha is combined into it (max / min) before the single refinement pass.
   */
  baseAlpha?: Float32Array;
  /**
   * Restricts refinement to an image-space box (imgly pipeline only). Alpha
   * outside it is preserved from the input mask, so the combined SAM pass only
   * re-refines the object that changed.
   */
  bboxOverride?: RefineBBox;
}

export const DEFAULT_REFINE_PARAMS: RefineParams = {
  logitWidth: 256,
  logitHeight: 256,
  padSize: 1024,
  reshapedSize: undefined,
  bboxLogitThreshold: 0,
  bboxMargin: 24,
  gain: 1,

  band: { lo: 0.02, hi: 0.98, dilate: 4 },
  guided: { radius: 8, eps: 2e-3, subsample: 4 },
  tighten: { lo: 0.2, hi: 0.92 },
  shrink: 0,
  fusion: { rLarge: 45, rSmall: 3 },
  hair: {
    enabled: false,
    dilate: 10,
    opts: {},
    guided: { radius: 4, eps: 1e-3, subsample: 2 },
  },

  combineOp: undefined,
  baseAlpha: undefined,
  bboxOverride: undefined,
};

/**
 * Deep-partial override accepted by `mergeRefineParams`: nested groups can be
 * tuned field by field. An explicit `tighten: null` disables that step.
 */
export type RefineParamsOverride = Omit<
  Partial<RefineParams>,
  "band" | "guided" | "tighten" | "fusion" | "hair"
> & {
  band?: Partial<BandParams>;
  guided?: Partial<GuidedParams>;
  tighten?: TightenParams | null;
  fusion?: Partial<FusionParams>;
  hair?: Partial<Omit<HairParams, "opts" | "guided">> & {
    opts?: HairOpts;
    guided?: Partial<GuidedParams>;
  };
};

/**
 * Deep-merges parameter overrides over the defaults. Nested groups are merged
 * field by field so callers only pass what they tune; an explicit `null`
 * `tighten` disables that step.
 */
export function mergeRefineParams(
  overrides?: RefineParamsOverride
): RefineParams {
  if (!overrides) return DEFAULT_REFINE_PARAMS;
  const def = DEFAULT_REFINE_PARAMS;
  return {
    ...def,
    ...overrides,
    band: { ...def.band, ...overrides.band },
    guided: { ...def.guided, ...overrides.guided },
    tighten:
      overrides.tighten === undefined ? def.tighten : overrides.tighten,
    fusion: { ...def.fusion, ...overrides.fusion },
    hair: {
      ...def.hair,
      ...overrides.hair,
      opts: { ...def.hair.opts, ...overrides.hair?.opts },
      guided: { ...def.hair.guided, ...overrides.hair?.guided },
    },
  };
}

export interface RefineTimings {
  totalMs: number;
  /** Step 0: logits/alpha sampling to the crop. */
  upscaleMs: number;
  /** Reserved for the sigmoid calibration (included in `upscaleMs`). */
  sigmoidMs: number;
  /** Step 1: uncertain edge band. */
  bandMs: number;
  /** Multi-object combination into `baseAlpha`. */
  combineMs: number;
  /** Step 2: Fast Guided Filter RGB. */
  guidedFilterMs: number;
  /** Step 3: tighten / soft shrink. */
  smoothstepMs: number;
  /** Step 6: hair matting. */
  hairMattingMs: number;
  /** Step 4: Blur-Fusion foreground estimation. */
  blurFusionMs: number;
  /** Step 5: RGBA composition. */
  composeMs: number;
}

export function createEmptyTimings(): RefineTimings {
  return {
    totalMs: 0,
    upscaleMs: 0,
    sigmoidMs: 0,
    bandMs: 0,
    combineMs: 0,
    guidedFilterMs: 0,
    smoothstepMs: 0,
    hairMattingMs: 0,
    blurFusionMs: 0,
    composeMs: 0,
  };
}

export interface RefineJobMessage {
  jobId: string;
  imageData: ImageData;
  source: RefineSource;
  /**
   * For `source === 'sam'`: Float32Array raw logits.
   * For `source === 'imgly'`: Uint8Array alpha `[0..255]`.
   */
  maskBuffer: Float32Array | Uint8Array;
  /** Explicit mask dimensions when `source === 'imgly'` differs from imageData. */
  maskWidth?: number;
  maskHeight?: number;
  params?: RefineParamsOverride;
}

export interface HairStats {
  /** Pixels inside the dilated hair band considered by the matting pass. */
  bandPixels: number;
  /** Band pixels whose alpha changed by more than 0.01. */
  changedPixels: number;
  /** Mean absolute alpha change over the changed pixels. */
  meanDelta: number;
}

export interface RefineResultMessage {
  jobId: string;
  rgba: ImageData;
  bbox: RefineBBox;
  timings: RefineTimings;
  /**
   * SAM only: raw (sigmoid) object alpha inside `bbox`, before combination and
   * refinement. Stored by the engine so a stack of clicks can be replayed.
   */
  objectAlpha?: Float32Array;
  /** Optional hair-matting effectiveness report (only when enabled). */
  hairStats?: HairStats;
}

export interface RefineErrorMessage {
  jobId: string;
  error: string;
  cancelled?: boolean;
}

export type RefineWorkerOutMessage = RefineResultMessage | RefineErrorMessage;
