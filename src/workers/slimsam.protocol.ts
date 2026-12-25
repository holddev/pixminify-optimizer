/**
 * Shared, typed protocol between the SlimSAM service (main thread) and its
 * dedicated Web Worker.
 *
 * The worker keeps the vision encoder result (image embeddings) in memory so
 * every click only runs the lightweight prompt-encoder/mask-decoder graph.
 */

export type SlimSamPhase = "download" | "init" | "encode" | "decode";

export type SlimSamErrorCode = "load" | "encode" | "decode" | "cancelled" | "unknown";

export interface SlimSamProgress {
  phase: SlimSamPhase;
  percent: number;
  loaded: number;
  total: number;
  file?: string;
  message: string;
}

export interface SlimSamLoadResult {
  cached: boolean;
  device: "wasm";
}

export interface SlimSamEmbedResult {
  width: number;
  height: number;
}

export interface SlimSamSegmentResult {
  /** Preview mask (0/255) returned only when `preview === true` (hover). */
  mask?: Uint8Array;
  /** Raw un-thresholded Float32 logits (256×256) returned when `preview === false`. */
  logits?: Float32Array;
  /** Width of the logit grid (256). */
  logitWidth?: number;
  /** Height of the logit grid (256). */
  logitHeight?: number;
  /** Unpadded resized input size `[height, width]` inside the 1024 square. */
  reshapedSize?: [number, number];
  /** Model square pad size (1024). */
  padSize?: number;
  /** Output / original image width. */
  width: number;
  /** Output / original image height. */
  height: number;
  /** Predicted IoU for the chosen candidate mask (0..1). */
  score: number;
}

export type SlimSamInMessage =
  | { type: "LOAD"; id: string }
  | { type: "EMBED"; id: string; imageKey: string; imageBlob: Blob }
  | {
      type: "SEGMENT";
      id: string;
      imageKey: string;
      x: number;
      y: number;
      /** Returns a small mask for live hover previews (skips full-res upscale). */
      preview?: boolean;
    }
  | { type: "RELEASE"; id: string };

export type SlimSamOutMessage =
  | { type: "PROGRESS"; id: string; progress: SlimSamProgress }
  | ({ type: "READY"; id: string } & SlimSamLoadResult)
  | ({ type: "EMBEDDED"; id: string } & SlimSamEmbedResult)
  | ({ type: "MASK"; id: string } & SlimSamSegmentResult)
  | {
      type: "ERROR";
      id: string;
      error: string;
      code: SlimSamErrorCode;
    }
  | { type: "RELEASED"; id: string };
