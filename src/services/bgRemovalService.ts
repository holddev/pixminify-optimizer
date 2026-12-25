/**
 * Performance & Architecture:
 *   - 100% Off-Main-Thread: Workers run model download, WebGPU/WASM inference,
 *     decoding, and alpha-matting without ever stalling the UI event loop.
 *   - Zero initial overhead: workers are instantiated lazily only upon
 *     explicit user action, and every engine is loaded with `import()`.
 *   - Two engines share one facade:
 *       • @imgly/background-removal → isnet_quint8, isnet_fp16, isnet
 *       • @huggingface/transformers (WebGPU) → BiRefNet lite
 *   - WebGPU priority with automatic CPU WASM fallback inside the imgly
 *     worker. BiRefNet only runs on WebGPU + shader-f16 and falls back to
 *     isnet_fp16 (handled by the signals store).
 *   - Model sizes:
 *       • isnet_quint8:  ~40 MB (Quantized, ultra-fast)
 *       • isnet_fp16:    ~80 MB (Half-precision, high-fidelity default)
 *       • birefnet_lite: ~115 MB (BiRefNet lite, fp16, WebGPU)
 *       • isnet:         ~168 MB (FP32 Full)
 * ─────────────────────────────────────────────────────────────────
 */

import type {
  BgWorkerInMessage,
  BgWorkerOutMessage,
  ProgressEvent,
} from "../workers/bgRemoval.worker";
import type {
  BiRefNetProgress,
  BiRefNetUnsupportedReason,
} from "../workers/birefnet.protocol";
import {
  birefnetService,
  BIREFNET_MODEL_ID,
  type ModelCacheState,
} from "./birefnetService";

export type ModelType = "isnet_quint8" | "isnet_fp16" | "isnet" | "birefnet_lite";
export type { ProgressEvent, ModelCacheState, BiRefNetUnsupportedReason };

export interface DeviceHardware {
  cores: number;
  memoryGb: number;
  isMobile: boolean;
}

export type ModelEngine = "imgly" | "transformers";

export interface ModelMeta {
  id: ModelType;
  name: string;
  tag: string;
  sizeFormatted: string;
  approxBytes: number;
  description: string;
  speedEstimate: string;
  useCase: string;
  engine: ModelEngine;
  /** Optional link to the model card / source. */
  href?: string;
  /** BiRefNet lite requires WebGPU with shader-f16. */
  requiresWebGpu?: boolean;
}

export const MODEL_METADATA: Record<ModelType, ModelMeta> = {
  isnet_quint8: {
    id: "isnet_quint8",
    name: "Rápido",
    tag: "INT8",
    sizeFormatted: "~40 MB",
    approxBytes: 40_000_000,
    description:
      "Carga ágil y menor consumo de memoria. Excelente para personas, ropa, productos y fondos definidos.",
    speedEstimate: "Procesado más ágil",
    useCase: "Retratos y productos",
    engine: "imgly",
  },
  isnet_fp16: {
    id: "isnet_fp16",
    name: "Equilibrado",
    tag: "FP16",
    sizeFormatted: "~80 MB",
    approxBytes: 80_000_000,
    description:
      "Mayor definición en siluetas complejas y texturas finas con un consumo moderado de RAM. Funciona en CPU y WebGPU.",
    speedEstimate: "Detalle balanceado",
    useCase: "Bordes complejos",
    engine: "imgly",
  },
  birefnet_lite: {
    id: "birefnet_lite",
    name: "Alta Precisión (BiRefNet lite)",
    tag: "BiRefNet",
    sizeFormatted: "~115 MB",
    approxBytes: 114_538_221,
    description:
      "Segmentación de alta fidelidad con BiRefNet lite en WebGPU. Excelente en cabello suelto, pelaje y bordes translúcidos.",
    speedEstimate: "Máxima fidelidad",
    useCase: "Cabello y transparencias",
    engine: "transformers",
    href: "https://huggingface.co/onnx-community/BiRefNet_lite-ONNX",
    requiresWebGpu: true,
  },
  isnet: {
    id: "isnet",
    name: "Alta Precisión (ISNet FP32)",
    tag: "FP32",
    sizeFormatted: "~168 MB",
    approxBytes: 168_000_000,
    description:
      "Máximo detalle de ISNet en FP32. Opción de comparación frente a BiRefNet lite; requiere más RAM y tiempo.",
    speedEstimate: "Máxima fidelidad",
    useCase: "Comparativa",
    engine: "imgly",
  },
};

/**
 * All four models are always shown in the panel: the three imgly ISNet
 * variants plus BiRefNet lite.
 */
export function getAvailableModels(): ModelType[] {
  return Object.keys(MODEL_METADATA) as ModelType[];
}

/**
 * Inspects host capabilities (CPU cores, Device Memory, UserAgent)
 */
export function detectDeviceHardware(): DeviceHardware {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { cores: 4, memoryGb: 4, isMobile: false };
  }
  const cores = navigator.hardwareConcurrency || 2;
  const memoryGb = (navigator as any).deviceMemory || 4;
  const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  return { cores, memoryGb, isMobile };
}

/**
 * Automatically picks the best model for the current device.
 * BiRefNet is opt-in because it requires WebGPU + shader-f16.
 */
export function pickAutoModel(): ModelType {
  const { cores, memoryGb, isMobile } = detectDeviceHardware();

  if (isMobile || cores <= 4 || memoryGb <= 4) {
    return "isnet_quint8"; // ~40 MB
  }
  if (cores >= 8 && memoryGb >= 8) {
    return "isnet_fp16"; // ~80 MB
  }
  return "isnet_quint8";
}

export interface RemovalResult {
  id: string;
  /**
   * Alpha mask (0 = transparent, 255 = visible) at original resolution.
   * Both AI engines return this directly from their workers; the engine is
   * the single source of truth for previews and PNG export.
   */
  mask?: Uint8Array;
  /** Legacy blob/url, only present on cached entries synced from the engine. */
  blob?: Blob;
  url?: string;
  width?: number;
  height?: number;
}

export interface ModelLoadResult {
  cached: boolean | null;
  device?: string;
}

function mapBiRefNetProgress(progress: BiRefNetProgress): ProgressEvent {
  const stage: ProgressEvent["stage"] =
    progress.phase === "download"
      ? "download"
      : progress.phase === "init"
        ? "init"
        : "inference";

  return {
    key: `birefnet:${progress.phase}`,
    current: progress.loaded,
    total: progress.total,
    percent: progress.percent,
    stage,
    message: progress.message,
  };
}

class BgRemovalService {
  private worker: Worker | null = null;
  private progressListeners = new Set<(p: ProgressEvent) => void>();
  private activeModel: ModelType = pickAutoModel();
  private loadedModels = new Set<ModelType>();
  private pendingPreload: {
    resolve: () => void;
    reject: (err: Error) => void;
  } | null = null;
  private pendingTasks = new Map<
    string,
    {
      resolve: (res: RemovalResult) => void;
      reject: (err: Error) => void;
    }
  >();

  constructor() {
    // Forward worker progress into the same stream used by imgly models.
    birefnetService.onProgress((progress) => {
      const event = mapBiRefNetProgress(progress);
      this.progressListeners.forEach((listener) => listener(event));
    });
  }

  /**
   * Lazily spawns the imgly Web Worker only when actually needed.
   */
  private getWorker(): Worker {
    if (!this.worker && typeof window !== "undefined") {
      this.worker = new Worker(
        new URL("../workers/bgRemoval.worker.ts", import.meta.url),
        { type: "module" }
      );

      this.worker.onmessage = (e: MessageEvent<BgWorkerOutMessage>) => {
        const msg = e.data;
        if (!msg) return;

        switch (msg.type) {
          case "PROGRESS": {
            this.progressListeners.forEach((fn) => fn(msg.event));
            break;
          }

          case "PRELOAD_DONE": {
            this.loadedModels.add(msg.model);
            if (this.pendingPreload) {
              this.pendingPreload.resolve();
              this.pendingPreload = null;
            }
            break;
          }

          case "RESULT": {
            const task = this.pendingTasks.get(msg.id);
            if (task) {
              task.resolve({
                id: msg.id,
                mask: msg.mask,
                width: msg.width,
                height: msg.height,
              });
              this.pendingTasks.delete(msg.id);
            }
            break;
          }

          case "ERROR": {
            if (msg.id) {
              const task = this.pendingTasks.get(msg.id);
              if (task) {
                task.reject(new Error(msg.error));
                this.pendingTasks.delete(msg.id);
              }
            } else if (this.pendingPreload) {
              this.pendingPreload.reject(new Error(msg.error));
              this.pendingPreload = null;
            }
            break;
          }
        }
      };

      this.worker.onerror = (err) => {
        console.error("[BgRemovalService] Worker Error:", err);
        if (this.pendingPreload) {
          this.pendingPreload.reject(new Error("Worker error during preload"));
          this.pendingPreload = null;
        }
        for (const [id, task] of this.pendingTasks.entries()) {
          task.reject(new Error("Worker crashed or failed"));
          this.pendingTasks.delete(id);
        }

        // El worker murió: ningún modelo imgly sigue en memoria y la próxima
        // operación debe crear un worker nuevo.
        for (const model of Array.from(this.loadedModels)) {
          if (MODEL_METADATA[model].engine === "imgly") {
            this.loadedModels.delete(model);
          }
        }
        const crashed = this.worker;
        this.worker = null;
        crashed?.terminate();
      };
    }

    if (!this.worker) {
      throw new Error("No se pudo inicializar el Web Worker de background removal");
    }
    return this.worker;
  }

  /**
   * Terminates the imgly worker only when it has no in-flight work, freeing
   * its models so only one engine stays in memory.
   */
  private releaseImglyIfIdle(): void {
    if (!this.worker) return;

    if (this.pendingTasks.size > 0 || this.pendingPreload) {
      console.warn(
        "[BgRemovalService] No se libera imgly: hay una operación en curso."
      );
      return;
    }

    this.worker.terminate();
    this.worker = null;
    for (const model of Array.from(this.loadedModels)) {
      if (MODEL_METADATA[model].engine === "imgly") {
        this.loadedModels.delete(model);
      }
    }
  }

  /**
   * Subscribes to download and computation progress events.
   */
  onProgress(fn: (p: ProgressEvent) => void): () => void {
    this.progressListeners.add(fn);
    return () => this.progressListeners.delete(fn);
  }

  setModel(model: ModelType): void {
    this.activeModel = model;
  }

  getModel(): ModelType {
    return this.activeModel;
  }

  isModelReady(model: ModelType = this.activeModel): boolean {
    if (model === "birefnet_lite") return birefnetService.isLoaded(BIREFNET_MODEL_ID);
    return this.loadedModels.has(model);
  }

  /**
   * Real browser-cache inspection. Only BiRefNet exposes verifiable entries;
   * imgly model files are handled by its own HTTP/resource caching.
   */
  checkCache(model: ModelType): Promise<ModelCacheState> {
    if (model === "birefnet_lite") {
      return birefnetService.inspectCache(BIREFNET_MODEL_ID);
    }
    return Promise.resolve("unknown");
  }

  /**
   * Checks WebGPU + shader-f16 inside the BiRefNet worker.
   */
  checkCapabilities() {
    return birefnetService.checkCapabilities();
  }

  /**
   * Preloads model assets into local browser cache via the appropriate worker.
   */
  async preload(model: ModelType = this.activeModel): Promise<ModelLoadResult> {
    if (model === "birefnet_lite") {
      // Keep a single engine in memory: free imgly before allocating BiRefNet.
      this.releaseImglyIfIdle();

      const result = await birefnetService.load(BIREFNET_MODEL_ID);
      this.loadedModels.add("birefnet_lite");
      return { cached: result.cached, device: result.device };
    }

    // Keep a single engine in memory: dispose BiRefNet before imgly.
    await birefnetService.release();
    this.loadedModels.delete("birefnet_lite");

    const worker = this.getWorker();

    return new Promise<ModelLoadResult>((resolve, reject) => {
      this.pendingPreload = {
        resolve: () => resolve({ cached: null }),
        reject,
      };
      worker.postMessage({
        type: "PRELOAD",
        model,
      } as BgWorkerInMessage);
    });
  }

  /**
   * Removes background off the main thread inside the selected worker.
   */
  async remove(
    input: File | Blob,
    model: ModelType = this.activeModel
  ): Promise<RemovalResult> {
    if (model === "birefnet_lite") {
      const result = await birefnetService.remove(input);
      return {
        id: result.id,
        mask: result.mask,
        width: result.width,
        height: result.height,
      };
    }

    const worker = this.getWorker();
    const id = crypto.randomUUID();

    return new Promise<RemovalResult>((resolve, reject) => {
      this.pendingTasks.set(id, { resolve, reject });
      worker.postMessage({
        type: "REMOVE",
        id,
        imageBlob: input,
        model,
      } as BgWorkerInMessage);
    });
  }

  /**
   * Releases a model's memory. BiRefNet disposes its ONNX sessions; imgly
   * releases its worker only when it is idle.
   */
  async release(model: ModelType = this.activeModel): Promise<void> {
    this.loadedModels.delete(model);

    if (model === "birefnet_lite") {
      await birefnetService.release();
      return;
    }

    this.releaseImglyIfIdle();
  }

  /**
   * Terminates both workers to release RAM/GPU VRAM if needed.
   */
  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.pendingTasks.clear();
      this.pendingPreload = null;
    }
    this.loadedModels.clear();
    birefnetService.terminate();
  }
}

export const bgRemovalService = new BgRemovalService();
