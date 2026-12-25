/**
 * imageCompressor.ts
 * ─────────────────────────────────────────────────────────────────
 * Client service for image compression using Web Workers pool.
 * ─────────────────────────────────────────────────────────────────
 */
import type { CompressorSettings, OutputFormat, ProcessedImageResult } from "../types";

export type CompressionResult = ProcessedImageResult;

interface WorkerTaskResult {
  resultBuffer: ArrayBuffer;
  type: string;
  outputWidth?: number;
  outputHeight?: number;
}

interface WorkerTask {
  id: string;
  bitmap?: ImageBitmap;
  width?: number;
  height?: number;
  buffer?: ArrayBuffer;
  format: OutputFormat;
  quality: number;
  options?: Record<string, any>;
  resolve: (res: WorkerTaskResult) => void;
  reject: (err: Error) => void;
}

/**
 * Dynamically computes optimal worker pool concurrency balancing power, thermal throttling, and RAM.
 * - Mobile: 1 worker (low/mid tier) or 2 workers (flagship >= 6 cores) to eliminate lag and avoid tab crash.
 * - Desktop: 2 to 3 workers for high throughput without memory bloat.
 */
export const getOptimalPoolSize = (): number => {
  if (typeof navigator === "undefined") return 2;
  const cores = navigator.hardwareConcurrency || 4;
  const isMobile =
    /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && typeof window !== "undefined" && window.innerWidth < 768);

  if (isMobile) {
    return cores >= 6 ? 2 : 1;
  }

  return Math.max(2, Math.min(Math.floor(cores / 2), 3));
};

export const POOL_SIZE = getOptimalPoolSize();

class ImageCompressorPool {
  private workers: { worker: Worker; busy: boolean }[] = [];
  private taskQueue: WorkerTask[] = [];
  private isInitialized = false;

  private initPool() {
    if (this.isInitialized || typeof window === "undefined") return;

    for (let i = 0; i < POOL_SIZE; i++) {
      const worker = new Worker(
        new URL("../workers/compression.worker.ts", import.meta.url),
        { type: "module" }
      );

      worker.onerror = (ev) => {
        console.error(
          `[CompressorPool] Worker ${i} Error:`,
          ev.message,
          `at ${ev.filename}:${ev.lineno}`,
          ev
        );
      };

      this.workers.push({ worker, busy: false });
    }
    this.isInitialized = true;
  }

  /**
   * Run a compression task transferring an ImageBitmap directly to the worker.
   * Completely offloads pixel extraction to OffscreenCanvas inside the worker.
   */
  public async runBitmapTask(
    bitmap: ImageBitmap,
    format: OutputFormat,
    quality: number,
    options?: Record<string, any>
  ): Promise<WorkerTaskResult> {
    this.initPool();

    return new Promise((resolve, reject) => {
      const task: WorkerTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        bitmap,
        format,
        quality,
        options,
        resolve,
        reject,
      };

      this.dispatch(task);
    });
  }

  /**
   * Run a compression task using raw buffer (legacy/fallback).
   */
  public async runTask(
    width: number,
    height: number,
    buffer: ArrayBuffer,
    format: OutputFormat,
    quality: number,
    options?: Record<string, any>
  ): Promise<WorkerTaskResult> {
    this.initPool();

    return new Promise((resolve, reject) => {
      const task: WorkerTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        width,
        height,
        buffer,
        format,
        quality,
        options,
        resolve,
        reject,
      };

      this.dispatch(task);
    });
  }

  private dispatch(task: WorkerTask) {
    const freeWorkerObj = this.workers.find((w) => !w.busy);

    if (freeWorkerObj) {
      freeWorkerObj.busy = true;
      const { worker } = freeWorkerObj;

      const handleMessage = (e: MessageEvent) => {
        const { id, success, resultBuffer, type, outputWidth, outputHeight, error } = e.data;
        if (id === task.id) {
          worker.removeEventListener("message", handleMessage);
          freeWorkerObj.busy = false;

          if (success && resultBuffer) {
            task.resolve({ resultBuffer, type, outputWidth, outputHeight });
          } else {
            task.reject(new Error(error || "Fallo en compresión de imagen"));
          }

          this.processNext();
        }
      };

      worker.addEventListener("message", handleMessage);

      // If ImageBitmap is passed, transfer it directly with zero-copy!
      if (task.bitmap) {
        worker.postMessage(
          {
            id: task.id,
            bitmap: task.bitmap,
            format: task.format,
            quality: task.quality,
            options: task.options,
          },
          [task.bitmap]
        );
      } else if (task.buffer) {
        worker.postMessage(
          {
            id: task.id,
            width: task.width,
            height: task.height,
            buffer: task.buffer,
            format: task.format,
            quality: task.quality,
            options: task.options,
          },
          [task.buffer]
        );
      }
    } else {
      this.taskQueue.push(task);
    }
  }

  private processNext() {
    if (this.taskQueue.length > 0) {
      const nextTask = this.taskQueue.shift();
      if (nextTask) this.dispatch(nextTask);
    }
  }

  public terminate() {
    this.workers.forEach((w) => w.worker.terminate());
    this.workers = [];
    this.taskQueue = [];
    this.isInitialized = false;
  }
}

export const compressorPool = new ImageCompressorPool();

/**
 * Compress a single File image using the Worker Pool with zero main-thread blocking.
 * createImageBitmap runs asynchronously in the browser background, then transfers
 * ownership to the worker which handles OffscreenCanvas pixel extraction.
 */
export async function compressSingleImage(
  file: File,
  format: OutputFormat = "webp",
  quality: number = 75,
  options?: Record<string, any>,
  customId?: string
): Promise<ProcessedImageResult> {
  const t0 = performance.now();
  const bitmap = await createImageBitmap(file);
  const srcWidth = bitmap.width;
  const srcHeight = bitmap.height;

  const { resultBuffer, type, outputWidth, outputHeight } =
    await compressorPool.runBitmapTask(bitmap, format, quality, options);

  const t1 = performance.now();
  const processTimeMs = Math.max(1, Math.round(t1 - t0));

  const blob = new Blob([resultBuffer], { type });
  const ext = format === "jpg" ? "jpg" : format === "oxipng" ? "png" : format;
  const fileName = file.name.replace(/\.[^.]+$/, `.${ext}`);
  const compressedFile = new File([blob], fileName, { type });
  const blobUrl = URL.createObjectURL(blob);

  const originalSize = file.size;
  const compressedSize = blob.size;
  const rawSaved = ((compressedSize - originalSize) / originalSize) * 100;
  const savedPercent = Number(rawSaved.toFixed(1));

  return {
    id: customId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    file: compressedFile,
    blobUrl,
    originalSize,
    compressedSize,
    savedPercent,
    processTimeMs,
    format,
    quality,
    outputWidth: outputWidth || srcWidth,
    outputHeight: outputHeight || srcHeight,
  };
}

/**
 * Extract codec options + resize/quantize payload from a CompressorSettings object
 */
export function extractCompressorOptions(settings: CompressorSettings): Record<string, any> {
  let formatOpts: Record<string, any> = {};
  switch (settings.format) {
    case "jpg":
      formatOpts = { ...settings.jpeg };
      break;
    case "webp":
      formatOpts = { ...settings.webp };
      break;
    case "avif":
      formatOpts = { ...settings.avif };
      break;
    case "oxipng":
    case "png":
      formatOpts = { ...settings.png };
      break;
    default:
      formatOpts = { ...settings.webp };
      break;
  }

  return {
    ...formatOpts,
    resize: { ...settings.resize },
    quantize: { ...settings.quantize },
  };
}

/**
 * Extract active quality number from CompressorSettings
 */
export function extractCompressorQuality(settings: CompressorSettings): number {
  switch (settings.format) {
    case "jpg":
      return settings.jpeg.quality;
    case "webp":
      return settings.webp.lossless ? 100 : settings.webp.quality;
    case "avif":
      return settings.avif.lossless ? 100 : settings.avif.quality;
    case "oxipng":
    case "png":
      return 100;
    default:
      return 75;
  }
}

export interface BatchItemInput {
  id: string;
  file: File;
}

let isBatchCancelled = false;

/**
 * Cancel and terminate the active batch processing queue immediately.
 */
export function cancelBatchProcessing(): void {
  isBatchCancelled = true;
  compressorPool.terminate();
}

/**
 * Compress a list of File images using a controlled multi-worker concurrency queue.
 * Ensures that AT MOST `concurrency` tasks are running at any given moment, and onItemStart is only
 * triggered when an item is actually pulled from the queue by an available worker.
 */
export async function compressBatchImages(
  items: (BatchItemInput | File)[],
  settings: CompressorSettings,
  onItemStart?: (id: string) => void,
  onItemProgress?: (
    id: string,
    processed: number,
    total: number,
    result?: ProcessedImageResult
  ) => void,
  concurrency: number = POOL_SIZE
): Promise<ProcessedImageResult[]> {
  const total = items.length;
  if (total === 0) return [];

  isBatchCancelled = false;
  let processed = 0;
  const results: ProcessedImageResult[] = [];
  const format = settings.format === "original" ? "webp" : settings.format;
  const quality = extractCompressorQuality(settings);
  const options = extractCompressorOptions(settings);

  let nextIndex = 0;

  // Each worker takes the next available item from the shared queue
  async function workerRunner() {
    while (nextIndex < total) {
      if (isBatchCancelled) break;

      const currentIndex = nextIndex++;
      const item = items[currentIndex];
      const id = typeof item === "object" && "id" in item ? item.id : `img-${currentIndex}`;
      const file = item instanceof File ? item : item.file;

      try {
        if (isBatchCancelled) break;

        // ONLY mark as processing when this worker is actively starting this specific item
        onItemStart?.(id);

        const res = await compressSingleImage(file, format, quality, options, id);

        if (isBatchCancelled) {
          URL.revokeObjectURL(res.blobUrl);
          break;
        }

        results.push(res);
        processed++;
        onItemProgress?.(id, processed, total, res);
      } catch (err) {
        if (!isBatchCancelled) {
          console.error("[BatchCompressor] Error compressing file:", file.name, err);
          processed++;
          onItemProgress?.(id, processed, total);
        }
      }
    }
  }

  // Run at most `POOL_SIZE` worker loops in parallel
  const activeWorkers = Array.from(
    { length: Math.min(concurrency, total) },
    () => workerRunner()
  );

  await Promise.all(activeWorkers);

  return results;
}


