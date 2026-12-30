/**
 * Shared, typed protocol between the BiRefNet Lite service (main thread)
 * and its dedicated Web Worker.
 *
 * Every message carries a request `id` so duplicated clicks, cancelled
 * operations and out-of-order responses can be correlated safely.
 */

export type BiRefNetPhase = "init" | "download" | "inference" | "encode";

export type BiRefNetDevice = "webgpu";

export type BiRefNetErrorCode =
  | "unsupported"
  | "load"
  | "inference"
  | "cancelled"
  | "unknown";

export type BiRefNetUnsupportedReason =
  | "no-gpu-api"
  | "no-adapter"
  | "no-shader-f16"
  | "error";

export interface BiRefNetCapabilities {
  webgpu: boolean;
  shaderF16: boolean;
  /** Why the device is not usable, when `webgpu && shaderF16` is false. */
  reason?: BiRefNetUnsupportedReason;
  /** Human-readable GPU adapter description, for diagnostics in the UI. */
  adapterDescription?: string;
}

export interface BiRefNetProgress {
  phase: BiRefNetPhase;
  percent: number;
  loaded: number;
  total: number;
  file?: string;
  message: string;
}

export interface BiRefNetLoadResult {
  model: string;
  cached: boolean;
  device: BiRefNetDevice;
}

export interface BiRefNetResult {
  /** Alpha channel (0 = transparent, 255 = visible) at original resolution. */
  mask: Uint8Array;
  width: number;
  height: number;
}

export type BiRefNetInMessage =
  | { type: "CHECK"; id: string }
  | {
      type: "LOAD";
      id: string;
      model: string;
      device: BiRefNetDevice;
      dtype: "fp16";
    }
  | { type: "PROCESS"; id: string; imageBlob: Blob }
  | { type: "RELEASE"; id: string };

export type BiRefNetOutMessage =
  | {
      type: "CAPABILITIES";
      id: string;
      capabilities: BiRefNetCapabilities;
    }
  | { type: "PROGRESS"; id: string; progress: BiRefNetProgress }
  | ({ type: "READY"; id: string } & BiRefNetLoadResult)
  | ({ type: "RESULT"; id: string } & BiRefNetResult)
  | {
      type: "ERROR";
      id: string;
      error: string;
      code: BiRefNetErrorCode;
      fallbackRecommended: boolean;
    }
  | { type: "RELEASED"; id: string };
