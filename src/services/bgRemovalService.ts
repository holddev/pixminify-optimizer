/**
 * 
 * Performance & Architecture:
 *   - 100% Off-Main-Thread: Worker runs model download, WebGPU/WASM inference,
 *     decoding, and alpha-matting without ever stalling the UI event loop.
 *   - Zero initial overhead: Worker is instantiated lazily only upon explicit user action.
 *   - WebGPU priority with automatic CPU WASM fallback inside the worker.
 *   - Model sizes:
 *       • isnet_quint8: ~40 MB (Quantized, ultra-fast)
 *       • isnet_fp16:   ~80 MB (Half-precision, high-fidelity default)
 *       • isnet:        ~168 MB (FP32 Full, maximum edge precision)
 * ─────────────────────────────────────────────────────────────────
 */

import type {
  BgWorkerInMessage,
  BgWorkerOutMessage,
  ProgressEvent,
} from "../workers/bgRemoval.worker";

export type ModelType = "isnet_quint8" | "isnet_fp16" | "isnet";
export type { ProgressEvent };

export interface DeviceHardware {
  cores: number;
  memoryGb: number;
  isMobile: boolean;
}

export interface ModelMeta {
  id: ModelType;
  name: string;
  tag: string;
  sizeFormatted: string;
  approxBytes: number;
  description: string;
  speedEstimate: string;
  useCase: string;
}

export const MODEL_METADATA: Record<ModelType, ModelMeta> = {
  isnet_quint8: {
    id: "isnet_quint8",
    name: "Rápido",
    tag: "INT8",
    sizeFormatted: "~40 MB",
    approxBytes: 40_000_000,
    description: "Carga ágil y menor consumo de memoria. Excelente para personas, ropa, productos y fondos definidos.",
    speedEstimate: "Procesado más ágil",
    useCase: "Retratos y productos",
  },
  isnet_fp16: {
    id: "isnet_fp16",
    name: "Equilibrado",
    tag: "FP16",
    sizeFormatted: "~80 MB",
    approxBytes: 80_000_000,
    description: "Mayor definición en siluetas complejas y texturas finas con un consumo moderado de RAM.",
    speedEstimate: "Detalle balanceado",
    useCase: "Bordes complejos",
  },
  isnet: {
    id: "isnet",
    name: "Alta Precisión",
    tag: "FP32",
    sizeFormatted: "~168 MB",
    approxBytes: 168_000_000,
    description: "Máximo detalle en hebras de cabello suelto, pelaje y bordes translúcidos. Requiere mayor tiempo de proceso.",
    speedEstimate: "Máxima fidelidad",
    useCase: "Cabello y transparencias",
  },
};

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
  blob: Blob;
  url: string;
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

  /**
   * Lazily spawns the Web Worker only when actually needed.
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
              const url = URL.createObjectURL(msg.blob);
              task.resolve({ id: msg.id, blob: msg.blob, url });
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
      };
    }

    if (!this.worker) {
      throw new Error("No se pudo inicializar el Web Worker de background removal");
    }
    return this.worker;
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
    return this.loadedModels.has(model);
  }

  /**
   * Preloads model assets into local browser cache via the Worker.
   */
  async preload(model: ModelType = this.activeModel): Promise<void> {
    const worker = this.getWorker();

    return new Promise<void>((resolve, reject) => {
      this.pendingPreload = { resolve, reject };
      worker.postMessage({
        type: "PRELOAD",
        model,
      } as BgWorkerInMessage);
    });
  }

  /**
   * Removes background off the main thread inside the dedicated Web Worker.
   */
  async remove(
    input: File | Blob,
    model: ModelType = this.activeModel
  ): Promise<RemovalResult> {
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
   * Terminates the background worker to release RAM/GPU VRAM if needed.
   */
  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.pendingTasks.clear();
      this.pendingPreload = null;
    }
  }
}

export const bgRemovalService = new BgRemovalService();
