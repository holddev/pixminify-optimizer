/**
 * Main-thread facade for the SlimSAM-77 worker.
 *
 * Responsibilities:
 *   - Lazily spawn the worker (never on page load).
 *   - Deduplicate concurrent loads / encoder runs.
 *   - Check the shared `transformers-cache` Cache API before claiming a model
 *     is cached.
 *   - Expose typed progress, embeddings and mask results to the signals store.
 */

import type {
  SlimSamEmbedResult,
  SlimSamErrorCode,
  SlimSamInMessage,
  SlimSamLoadResult,
  SlimSamOutMessage,
  SlimSamProgress,
  SlimSamSegmentResult,
} from "../workers/slimsam.protocol";

export const SLIMSAM_MODEL_ID = "Xenova/slimsam-77-uniform";
export const SLIMSAM_CACHE_NAME = "transformers-cache";
export const SLIMSAM_VISION_FILE = "onnx/vision_encoder_quantized.onnx";
export const SLIMSAM_DECODER_FILE = "onnx/prompt_encoder_mask_decoder_quantized.onnx";

const REQUIRED_CACHE_FILES: Array<{ file: string; minBytes: number }> = [
  { file: "config.json", minBytes: 1 },
  { file: "preprocessor_config.json", minBytes: 1 },
  { file: SLIMSAM_VISION_FILE, minBytes: 4_000_000 },
  { file: SLIMSAM_DECODER_FILE, minBytes: 2_000_000 },
];

export type SlimSamCacheState =
  | "unknown"
  | "checking"
  | "not-cached"
  | "cached"
  | "unavailable";

export interface SlimSamLoadInfo {
  cached: boolean;
  device: "wasm";
}

export interface SlimSamMaskResult extends SlimSamSegmentResult {
  id: string;
}

export class SlimSamError extends Error {
  code: SlimSamErrorCode;

  constructor(message: string, code: SlimSamErrorCode = "unknown") {
    super(message);
    this.name = "SlimSamError";
    this.code = code;
  }
}

interface PendingRequest<T = unknown> {
  resolve: (value: T) => void;
  reject: (reason: Error) => void;
}

function modelFileUrl(file: string): string {
  return `https://huggingface.co/${SLIMSAM_MODEL_ID}/resolve/main/${file}`;
}

class SlimSamService {
  private worker: Worker | null = null;
  private requestSequence = 0;
  private pending = new Map<string, PendingRequest>();
  private progressListeners = new Set<(progress: SlimSamProgress) => void>();
  private loadPromise: Promise<SlimSamLoadInfo> | null = null;
  private releasePromise: Promise<void> | null = null;
  private loaded = false;
  private embeddings = new Map<string, Promise<SlimSamEmbedResult>>();
  private embedded = new Map<string, SlimSamEmbedResult>();

  private nextId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    this.requestSequence += 1;
    return `slimsam-${this.requestSequence}`;
  }

  private getWorker(): Worker {
    if (!this.worker && typeof window !== "undefined") {
      this.worker = new Worker(
        new URL("../workers/slimsam.worker.ts", import.meta.url),
        { type: "module" }
      );

      this.worker.onmessage = (event: MessageEvent<SlimSamOutMessage>) => {
        const message = event.data;
        if (!message || typeof message !== "object") return;

        switch (message.type) {
          case "PROGRESS": {
            this.progressListeners.forEach((listener) => listener(message.progress));
            break;
          }

          case "READY": {
            this.loaded = true;
            this.settle(message.id, {
              cached: message.cached,
              device: message.device,
            } satisfies SlimSamLoadInfo);
            break;
          }

          case "EMBEDDED": {
            this.settle(message.id, {
              width: message.width,
              height: message.height,
            } satisfies SlimSamEmbedResult);
            break;
          }

          case "MASK": {
            this.settle(message.id, {
              mask: message.mask,
              logits: message.logits,
              logitWidth: message.logitWidth,
              logitHeight: message.logitHeight,
              reshapedSize: message.reshapedSize,
              padSize: message.padSize,
              width: message.width,
              height: message.height,
              score: message.score,
            } satisfies SlimSamSegmentResult);
            break;
          }

          case "RELEASED": {
            this.loaded = false;
            this.embedded.clear();
            this.embeddings.clear();
            this.settle(message.id, undefined);
            break;
          }

          case "ERROR": {
            const pending = this.pending.get(message.id);
            if (!pending) break;
            this.pending.delete(message.id);
            pending.reject(new SlimSamError(message.error, message.code));
            break;
          }
        }
      };

      this.worker.onerror = (event) => {
        console.error("[SlimSamService] Worker error:", event);
        const error = new SlimSamError(
          "El worker de SlimSAM-77 se detuvo inesperadamente.",
          "unknown"
        );
        for (const pending of this.pending.values()) {
          pending.reject(error);
        }
        this.pending.clear();
        this.loaded = false;
        this.embedded.clear();

        const crashed = this.worker;
        this.worker = null;
        crashed?.terminate();
      };
    }

    if (!this.worker) {
      throw new SlimSamError(
        "No se pudo inicializar el Web Worker de SlimSAM-77.",
        "load"
      );
    }

    return this.worker;
  }

  private settle<T>(id: string, value: T): void {
    const pending = this.pending.get(id);
    if (!pending) return;
    this.pending.delete(id);
    pending.resolve(value);
  }

  private send<T>(message: SlimSamInMessage): Promise<T> {
    const worker = this.getWorker();
    return new Promise<T>((resolve, reject) => {
      this.pending.set(message.id, {
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      worker.postMessage(message);
    });
  }

  onProgress(listener: (progress: SlimSamProgress) => void): () => void {
    this.progressListeners.add(listener);
    return () => this.progressListeners.delete(listener);
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  isLoading(): boolean {
    return this.loadPromise !== null;
  }

  hasEmbedding(imageKey: string): boolean {
    return this.embedded.has(imageKey);
  }

  /**
   * Real cache verification against the shared `transformers-cache`.
   */
  async inspectCache(): Promise<SlimSamCacheState> {
    if (typeof caches === "undefined") return "unavailable";

    try {
      const cache = await caches.open(SLIMSAM_CACHE_NAME);

      for (const { file, minBytes } of REQUIRED_CACHE_FILES) {
        const response = await cache.match(modelFileUrl(file));
        if (!response) return "not-cached";

        const headerLength = Number(response.headers.get("content-length"));
        if (Number.isFinite(headerLength) && headerLength > 0) {
          if (headerLength < minBytes) return "not-cached";
          continue;
        }

        const blob = await response.clone().blob();
        if (blob.size < minBytes) return "not-cached";
      }

      return "cached";
    } catch (err) {
      console.warn("[SlimSamService] No se pudo leer la caché del navegador:", err);
      return "unavailable";
    }
  }

  /**
   * Loads the model once. Concurrent calls share the same promise.
   */
  async load(): Promise<SlimSamLoadInfo> {
    if (this.loadPromise) return this.loadPromise;

    if (this.releasePromise) {
      await this.releasePromise.catch(() => undefined);
      if (this.loadPromise) return this.loadPromise;
    }

    if (this.loaded) {
      const state = await this.inspectCache();
      return { cached: state === "cached", device: "wasm" };
    }

    this.loadPromise = this.send<SlimSamLoadInfo>({
      type: "LOAD",
      id: this.nextId(),
    })
      .then((result) => {
        this.loaded = true;
        return result;
      })
      .finally(() => {
        this.loadPromise = null;
      });

    return this.loadPromise;
  }

  /**
   * Runs the vision encoder once per image and caches the embeddings inside
   * the worker. Safe to call repeatedly for the same image.
   */
  embed(imageKey: string, imageBlob: Blob): Promise<SlimSamEmbedResult> {
    const inFlight = this.embeddings.get(imageKey);
    if (inFlight) return inFlight;

    if (this.embedded.has(imageKey)) {
      return Promise.resolve(this.embedded.get(imageKey)!);
    }

    const id = this.nextId();

    const promise = this.send<SlimSamEmbedResult>({
      type: "EMBED",
      id,
      imageKey,
      imageBlob,
    })
      .then((result) => {
        this.embedded.set(imageKey, result);
        return result;
      })
      .finally(() => {
        this.embeddings.delete(imageKey);
      });

    this.embeddings.set(imageKey, promise);
    return promise;
  }

  /**
   * Runs only the decoder for the given click.
   * `preview` returns a small mask suitable for live hover feedback.
   */
  async segment(
    imageKey: string,
    x: number,
    y: number,
    options: { preview?: boolean } = {}
  ): Promise<SlimSamMaskResult> {
    if (!this.loaded) {
      throw new SlimSamError("SlimSAM-77 no está cargado en memoria.", "load");
    }

    const inFlight = this.embeddings.get(imageKey);
    if (inFlight) await inFlight;

    const id = this.nextId();

    try {
      const result = await this.send<SlimSamSegmentResult>({
        type: "SEGMENT",
        id,
        imageKey,
        x,
        y,
        preview: options.preview ?? false,
      });

      return { id, ...result };
    } catch (err) {
      // The worker keeps only the two most recent embeddings. If this image
      // was evicted, drop our bookkeeping so the next click re-runs the encoder.
      if (err instanceof SlimSamError && err.code === "encode") {
        this.embedded.delete(imageKey);
      }
      throw err;
    }
  }

  /**
   * Disposes the ONNX sessions and clears the in-worker embeddings.
   */
  async release(): Promise<void> {
    if (this.releasePromise) return this.releasePromise;

    if (this.loadPromise) {
      await this.loadPromise.catch(() => undefined);
    }

    if (!this.worker) {
      this.loaded = false;
      return;
    }

    this.releasePromise = this.send<void>({
      type: "RELEASE",
      id: this.nextId(),
    })
      .then(() => {
        this.loaded = false;
        this.embedded.clear();
        this.embeddings.clear();
      })
      .catch((err) => {
        console.warn("[SlimSamService] Error liberando el modelo:", err);
        this.terminate();
      })
      .finally(() => {
        this.releasePromise = null;
      });

    return this.releasePromise;
  }

  terminate(): void {
    if (this.pending.size > 0) {
      const error = new SlimSamError(
        "El worker de SlimSAM-77 fue terminado.",
        "cancelled"
      );
      for (const pending of this.pending.values()) {
        pending.reject(error);
      }
      this.pending.clear();
    }

    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.loaded = false;
    this.embedded.clear();
    this.embeddings.clear();
  }
}

export const slimSamService = new SlimSamService();
