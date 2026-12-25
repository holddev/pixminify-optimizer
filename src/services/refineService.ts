/**
 * Main-thread facade for `refine.worker.ts`.
 *
 * Manages worker lifecycle, zero-copy transferable `postMessage` calls, and
 * stale-job cancellation whenever a newer refinement request arrives.
 *
 * @example Direct Web Worker usage from the main thread with Transferables:
 * ```ts
 * const worker = new Worker(
 *   new URL("../workers/refine.worker.ts", import.meta.url),
 *   { type: "module" }
 * );
 *
 * const jobId = crypto.randomUUID();
 * // Clone if the main thread still needs the original pixel/logit buffers:
 * const imageCopy = new ImageData(new Uint8ClampedArray(baseImageData.data), baseImageData.width, baseImageData.height);
 * const logitsCopy = new Float32Array(rawSamLogits256x256);
 *
 * worker.onmessage = (event) => {
 *   const { jobId: doneId, rgba, timings, error, cancelled } = event.data;
 *   if (cancelled) return;
 *   if (error) { console.error(error); return; }
 *   if (doneId === jobId && rgba) {
 *     ctx.putImageData(rgba, 0, 0);
 *     console.debug("Refinement timings (ms):", timings);
 *   }
 * };
 *
 * worker.postMessage(
 *   {
 *     jobId,
 *     imageData: imageCopy,
 *     source: "sam",
 *     maskBuffer: logitsCopy,
 *     params: { reshapedSize: [576, 1024], hair: { enabled: false } },
 *   },
 *   [imageCopy.data.buffer, logitsCopy.buffer]
 * );
 * ```
 */

import type {
  HairStats,
  RefineBBox,
  RefineErrorMessage,
  RefineJobMessage,
  RefineParams,
  RefineParamsOverride,
  RefineResultMessage,
  RefineSource,
  RefineTimings,
  RefineWorkerOutMessage,
} from "../workers/refine.protocol";

export type {
  HairStats,
  RefineBBox,
  RefineParams,
  RefineParamsOverride,
  RefineSource,
  RefineTimings,
};

export interface RefineOutput {
  jobId: string;
  rgba: ImageData;
  bbox: RefineBBox;
  timings: RefineTimings;
  /** SAM only: raw object alpha inside `bbox`, before combination/refinement. */
  objectAlpha?: Float32Array;
  /** Effectiveness of the optional hair pass. */
  hairStats?: HairStats;
}

export class RefineCancelledError extends Error {
  constructor(message = "El refinado fue cancelado por una petición más reciente.") {
    super(message);
    this.name = "RefineCancelledError";
  }
}

interface PendingJob {
  resolve: (output: RefineOutput) => void;
  reject: (err: Error) => void;
}

class RefineService {
  private worker: Worker | null = null;
  private pending = new Map<string, PendingJob>();
  private latestJobId: string | null = null;
  private seq = 0;

  private nextJobId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    this.seq += 1;
    return `refine-${this.seq}`;
  }

  private getWorker(): Worker {
    if (!this.worker && typeof window !== "undefined") {
      this.worker = new Worker(
        new URL("../workers/refine.worker.ts", import.meta.url),
        { type: "module" }
      );

      this.worker.onmessage = (event: MessageEvent<RefineWorkerOutMessage>) => {
        const msg = event.data;
        if (!msg || typeof msg !== "object") return;

        const job = this.pending.get(msg.jobId);
        if (!job) return;
        this.pending.delete(msg.jobId);

        if ("error" in msg) {
          const errMsg = msg as RefineErrorMessage;
          if (errMsg.cancelled) {
            job.reject(new RefineCancelledError(errMsg.error));
          } else {
            job.reject(new Error(errMsg.error));
          }
          return;
        }

        const res = msg as RefineResultMessage;
        if (this.latestJobId && res.jobId !== this.latestJobId) {
          job.reject(new RefineCancelledError());
          return;
        }

        job.resolve({
          jobId: res.jobId,
          rgba: res.rgba,
          bbox: res.bbox,
          timings: res.timings,
          objectAlpha: res.objectAlpha,
          hairStats: res.hairStats,
        });
      };

      this.worker.onerror = (event) => {
        console.error("[RefineService] Worker error:", event);
        const error = new Error("El worker de refinado de bordes falló inesperadamente.");
        for (const job of this.pending.values()) {
          job.reject(error);
        }
        this.pending.clear();
        const crashed = this.worker;
        this.worker = null;
        crashed?.terminate();
      };
    }

    if (!this.worker) {
      throw new Error("No se pudo inicializar refine.worker.ts");
    }
    return this.worker;
  }

  /** Cancels superseded pending promises when a newer job starts. */
  private supersedeOlderJobs(newJobId: string): void {
    for (const [id, pending] of this.pending.entries()) {
      if (id !== newJobId) {
        this.pending.delete(id);
        pending.reject(new RefineCancelledError());
      }
    }
  }

  /**
   * Sends a refinement job to `refine.worker.ts` using zero-copy Transferables.
   * By default creates transferable copies of `imageData` / `maskBuffer` unless
   * `transferImage` / `transferMask` are set, keeping caller buffers intact.
   */
  refine(options: {
    imageData: ImageData;
    source: RefineSource;
    maskBuffer: Float32Array | Uint8Array;
    maskWidth?: number;
    maskHeight?: number;
    params?: RefineParamsOverride;
    transferImage?: boolean;
    transferMask?: boolean;
    cancelOlder?: boolean;
  }): Promise<RefineOutput> {
    const worker = this.getWorker();
    const jobId = this.nextJobId();
    this.latestJobId = jobId;

    if (options.cancelOlder !== false) {
      this.supersedeOlderJobs(jobId);
    }

    const imgPayload = options.transferImage
      ? options.imageData
      : new ImageData(
          new Uint8ClampedArray(options.imageData.data),
          options.imageData.width,
          options.imageData.height
        );

    const maskPayload = options.transferMask
      ? options.maskBuffer
      : options.maskBuffer instanceof Float32Array
        ? new Float32Array(options.maskBuffer)
        : new Uint8Array(options.maskBuffer);

    const transfers: Transferable[] = [imgPayload.data.buffer, maskPayload.buffer];
    const paramsCopy: RefineParamsOverride | undefined = options.params
      ? { ...options.params }
      : undefined;

    if (paramsCopy?.baseAlpha) {
      const baseAlphaCopy = new Float32Array(paramsCopy.baseAlpha);
      paramsCopy.baseAlpha = baseAlphaCopy;
      transfers.push(baseAlphaCopy.buffer);
    }

    const message: RefineJobMessage = {
      jobId,
      imageData: imgPayload,
      source: options.source,
      maskBuffer: maskPayload,
      maskWidth: options.maskWidth,
      maskHeight: options.maskHeight,
      params: paramsCopy,
    };

    return new Promise<RefineOutput>((resolve, reject) => {
      this.pending.set(jobId, { resolve, reject });
      worker.postMessage(message, transfers);
    });
  }

  refineSam(options: {
    imageData: ImageData;
    logits: Float32Array;
    reshapedSize?: [number, number];
    logitWidth?: number;
    logitHeight?: number;
    padSize?: number;
    params?: RefineParamsOverride;
    cancelOlder?: boolean;
  }): Promise<RefineOutput> {
    return this.refine({
      imageData: options.imageData,
      source: "sam",
      maskBuffer: options.logits,
      cancelOlder: options.cancelOlder,
      params: {
        ...options.params,
        logitWidth: options.logitWidth ?? 256,
        logitHeight: options.logitHeight ?? 256,
        padSize: options.padSize ?? 1024,
        reshapedSize: options.reshapedSize,
      },
    });
  }

  refineImgly(options: {
    imageData: ImageData;
    mask: Uint8Array;
    maskWidth?: number;
    maskHeight?: number;
    params?: RefineParamsOverride;
    cancelOlder?: boolean;
  }): Promise<RefineOutput> {
    return this.refine({
      imageData: options.imageData,
      source: "imgly",
      maskBuffer: options.mask,
      maskWidth: options.maskWidth,
      maskHeight: options.maskHeight,
      cancelOlder: options.cancelOlder,
      params: options.params,
    });
  }

  terminate(): void {
    for (const job of this.pending.values()) {
      job.reject(new RefineCancelledError("Worker de refinado terminado."));
    }
    this.pending.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.latestJobId = null;
  }
}

export const refineService = new RefineService();
