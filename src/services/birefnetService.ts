/**
 * Main-thread facade for the BiRefNet Lite worker.
 *
 * Responsibilities:
 *   - Lazily spawn the worker (never on page load).
 *   - Deduplicate concurrent loads (double clicks) into one request.
 *   - Check the browser Cache API before claiming a model is "cached".
 *   - Expose typed progress, results and errors to the signals store.
 */

import type {
  BiRefNetCapabilities,
  BiRefNetErrorCode,
  BiRefNetInMessage,
  BiRefNetOutMessage,
  BiRefNetProgress,
  BiRefNetResult,
} from "../workers/birefnet.protocol";

export const BIREFNET_MODEL_ID = "onnx-community/BiRefNet_lite-ONNX";
export const BIREFNET_CACHE_NAME = "transformers-cache";
export const BIREFNET_ONNX_FILE = "onnx/model_fp16.onnx";

const REQUIRED_CACHE_FILES = [
  "config.json",
  "preprocessor_config.json",
  BIREFNET_ONNX_FILE,
];

export type ModelCacheState =
  | "unknown"
  | "checking"
  | "not-cached"
  | "cached"
  | "unavailable";

export interface BiRefNetLoadResult {
  model: string;
  cached: boolean;
  device: "webgpu";
}

export interface BiRefNetRemovalResult extends BiRefNetResult {
  id: string;
}

export class BirefNetError extends Error {
  code: BiRefNetErrorCode;
  fallbackRecommended: boolean;

  constructor(
    message: string,
    code: BiRefNetErrorCode = "unknown",
    fallbackRecommended = true
  ) {
    super(message);
    this.name = "BirefNetError";
    this.code = code;
    this.fallbackRecommended = fallbackRecommended;
  }
}

interface PendingRequest<T = unknown> {
  resolve: (value: T) => void;
  reject: (reason: Error) => void;
}

function modelFileUrl(model: string, file: string): string {
  return `https://huggingface.co/${model}/resolve/main/${file}`;
}

class BiRefNetService {
  private worker: Worker | null = null;
  private requestSequence = 0;
  private pending = new Map<string, PendingRequest>();
  private progressListeners = new Set<(progress: BiRefNetProgress) => void>();
  private capabilitiesPromise: Promise<BiRefNetCapabilities> | null = null;
  private loadPromise: Promise<BiRefNetLoadResult> | null = null;
  private releasePromise: Promise<void> | null = null;
  private loadedModel: string | null = null;
  private activeProcesses = 0;
  private idleWaiters: Array<() => void> = [];

  private nextId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    this.requestSequence += 1;
    return `birefnet-${this.requestSequence}`;
  }

  private getWorker(): Worker {
    if (!this.worker && typeof window !== "undefined") {
      this.worker = new Worker(
        new URL("../workers/birefnet.worker.ts", import.meta.url),
        { type: "module" }
      );

      this.worker.onmessage = (event: MessageEvent<BiRefNetOutMessage>) => {
        const message = event.data;
        if (!message || typeof message !== "object") return;

        switch (message.type) {
          case "PROGRESS": {
            this.progressListeners.forEach((listener) => listener(message.progress));
            break;
          }

          case "CAPABILITIES": {
            this.settle(message.id, message.capabilities);
            break;
          }

          case "READY": {
            this.loadedModel = message.model;
            this.settle(message.id, {
              model: message.model,
              cached: message.cached,
              device: message.device,
            } satisfies BiRefNetLoadResult);
            break;
          }

          case "RESULT": {
            this.settle(message.id, {
              mask: message.mask,
              width: message.width,
              height: message.height,
            } satisfies BiRefNetResult);
            break;
          }

          case "RELEASED": {
            this.loadedModel = null;
            this.settle(message.id, undefined);
            break;
          }

          case "ERROR": {
            const pending = this.pending.get(message.id);
            if (!pending) break;
            this.pending.delete(message.id);
            pending.reject(
              new BirefNetError(
                message.error,
                message.code,
                message.fallbackRecommended
              )
            );
            break;
          }
        }
      };

      this.worker.onerror = (event) => {
        console.error("[BiRefNetService] Worker error:", event);
        const error = new BirefNetError(
          "El worker de BiRefNet lite se detuvo inesperadamente.",
          "unknown",
          true
        );
        for (const pending of this.pending.values()) {
          pending.reject(error);
        }
        this.pending.clear();
        this.loadedModel = null;
        this.capabilitiesPromise = null;

        // Descarta el worker muerto para que la próxima petición cree uno
        // nuevo en lugar de enviar mensajes a un worker terminado.
        const crashed = this.worker;
        this.worker = null;
        crashed?.terminate();
      };
    }

    if (!this.worker) {
      throw new BirefNetError(
        "No se pudo inicializar el Web Worker de BiRefNet lite.",
        "load",
        true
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

  private send<T>(message: BiRefNetInMessage): Promise<T> {
    const worker = this.getWorker();
    return new Promise<T>((resolve, reject) => {
      this.pending.set(message.id, {
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      worker.postMessage(message);
    });
  }

  onProgress(listener: (progress: BiRefNetProgress) => void): () => void {
    this.progressListeners.add(listener);
    return () => this.progressListeners.delete(listener);
  }

  /**
   * Queries `navigator.gpu` inside the worker and caches the answer.
   */
  checkCapabilities(): Promise<BiRefNetCapabilities> {
    if (!this.capabilitiesPromise) {
      this.capabilitiesPromise = this.send<BiRefNetCapabilities>({
        type: "CHECK",
        id: this.nextId(),
      }).catch((err) => {
        this.capabilitiesPromise = null;
        throw err;
      });
    }
    return this.capabilitiesPromise;
  }

  /**
   * Real cache verification. Only returns "cached" when all weights and
   * configs can be read back from the Cache API.
   */
  async inspectCache(model: string = BIREFNET_MODEL_ID): Promise<ModelCacheState> {
    if (typeof caches === "undefined") return "unavailable";

    try {
      const cache = await caches.open(BIREFNET_CACHE_NAME);

      const configResponse = await cache.match(modelFileUrl(model, "config.json"));
      if (!configResponse) return "not-cached";

      const config = await configResponse
        .clone()
        .json()
        .catch(() => null);
      if (!config || typeof config !== "object" || !config.model_type) {
        return "not-cached";
      }

      for (const file of REQUIRED_CACHE_FILES) {
        const response = await cache.match(modelFileUrl(model, file));
        if (!response) return "not-cached";

        const length = Number(response.headers.get("content-length"));
        if (!Number.isFinite(length) || length <= 0) return "not-cached";
        if (file === BIREFNET_ONNX_FILE && length < 1_000_000) return "not-cached";
      }

      return "cached";
    } catch (err) {
      console.warn("[BiRefNetService] No se pudo leer la caché del navegador:", err);
      return "unavailable";
    }
  }

  isLoaded(model: string = BIREFNET_MODEL_ID): boolean {
    return this.loadedModel === model;
  }

  isLoading(): boolean {
    return this.loadPromise !== null;
  }

  /**
   * Loads the model once. Concurrent calls share the same promise, so a
   * double click cannot start two downloads.
   */
  async load(model: string = BIREFNET_MODEL_ID): Promise<BiRefNetLoadResult> {
    if (this.loadPromise) return this.loadPromise;

    // Nunca se carga mientras una liberación previa sigue en curso: el
    // pipeline se dispone una sola vez y la nueva carga parte limpia.
    if (this.releasePromise) {
      await this.releasePromise.catch(() => undefined);
      if (this.loadPromise) return this.loadPromise;
    }

    if (this.isLoaded(model)) {
      const cacheState = await this.inspectCache(model);
      return {
        model,
        cached: cacheState === "cached",
        device: "webgpu",
      };
    }

    this.loadPromise = this.send<Omit<BiRefNetLoadResult, "cached"> & {
      cached?: boolean;
    }>({
      type: "LOAD",
      id: this.nextId(),
      model,
      device: "webgpu",
      dtype: "fp16",
    })
      .then((result) => {
        const normalized: BiRefNetLoadResult = {
          model: result.model,
          cached: Boolean(result.cached),
          device: result.device,
        };
        this.loadedModel = normalized.model;
        return normalized;
      })
      .finally(() => {
        this.loadPromise = null;
      });

    return this.loadPromise;
  }

  /**
   * Runs inference on a Blob and returns the raw alpha mask (transferable),
   * avoiding a PNG encode in the worker plus a decode on the main thread.
   */
  async remove(imageBlob: Blob): Promise<BiRefNetRemovalResult> {
    if (this.loadPromise) {
      await this.loadPromise;
    }

    if (!this.isLoaded()) {
      throw new BirefNetError(
        "El modelo BiRefNet lite no está cargado en memoria.",
        "load",
        true
      );
    }

    const id = this.nextId();
    this.activeProcesses += 1;

    try {
      const result = await this.send<BiRefNetResult>({
        type: "PROCESS",
        id,
        imageBlob,
      });

      return { id, ...result };
    } finally {
      this.activeProcesses = Math.max(0, this.activeProcesses - 1);
      if (this.activeProcesses === 0) {
        const waiters = this.idleWaiters;
        this.idleWaiters = [];
        waiters.forEach((resolve) => resolve());
      }
    }
  }

  /**
   * Disposes the ONNX sessions/VRAM of the current model.
   */
  async release(): Promise<void> {
    if (this.releasePromise) return this.releasePromise;

    if (this.loadPromise) {
      await this.loadPromise.catch(() => undefined);
    }

    // Never dispose the pipeline while an inference is still using it.
    if (this.activeProcesses > 0) {
      await new Promise<void>((resolve) => this.idleWaiters.push(resolve));
    }

    if (!this.worker) {
      this.loadedModel = null;
      return;
    }

    this.releasePromise = this.send<void>({
      type: "RELEASE",
      id: this.nextId(),
    })
      .then(() => {
        this.loadedModel = null;
      })
      .catch((err) => {
        console.warn("[BiRefNetService] Error liberando el modelo:", err);
        this.terminate();
      })
      .finally(() => {
        this.releasePromise = null;
      });

    return this.releasePromise;
  }

  terminate(): void {
    // Rechaza cualquier petición en curso para que ningún `await` quede
    // colgado para siempre tras terminar el worker.
    if (this.pending.size > 0) {
      const error = new BirefNetError(
        "El worker de BiRefNet lite fue terminado.",
        "cancelled",
        true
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
    this.loadedModel = null;
    this.capabilitiesPromise = null;
  }
}

export const birefnetService = new BiRefNetService();
