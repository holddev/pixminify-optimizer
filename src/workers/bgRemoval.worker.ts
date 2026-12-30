/**
 * Dedicated Web Worker for @imgly/background-removal.
 * 
 * Guarantees 100% off-main-thread execution:
 *   - Zero UI thread blocking during tensor compute, decode, or encode.
 *   - Intelligent WebGPU priority with automatic CPU WASM fallback.
 *   - Real-time progress broadcasting back to the main thread.
 * ─────────────────────────────────────────────────────────────────
 */

export type ModelType = "isnet_quint8" | "isnet_fp16" | "isnet";

type ImglyModule = typeof import("@imgly/background-removal");

let imglyPromise: Promise<ImglyModule> | null = null;

/**
 * The library is loaded with a dynamic import so the worker bundle stays
 * light and the ~MBs of imgly runtime are only fetched when a model is
 * actually activated.
 */
function getImgly(): Promise<ImglyModule> {
  if (!imglyPromise) {
    imglyPromise = import("@imgly/background-removal");
  }
  return imglyPromise;
}

export interface ProgressEvent {
  key: string;
  current: number;
  total: number;
  percent: number;
  stage: "download" | "inference" | "init";
  message: string;
}

export type BgWorkerInMessage =
  | { type: "INIT" }
  | { type: "PRELOAD"; model: ModelType }
  | { type: "REMOVE"; id: string; imageBlob: Blob; model: ModelType };

export type BgWorkerOutMessage =
  | { type: "READY"; hasWebGpu: boolean }
  | { type: "PROGRESS"; id?: string; event: ProgressEvent }
  | { type: "PRELOAD_DONE"; model: ModelType }
  | {
      type: "RESULT";
      id: string;
      /** Alpha channel (0 = transparent, 255 = visible) at original resolution. */
      mask: Uint8Array;
      width: number;
      height: number;
    }
  | { type: "ERROR"; id?: string; error: string };

let cachedWebGpuSupport: boolean | null = null;

/**
 * Checks whether WebGPU is available and can request an adapter inside the worker.
 */
async function checkWebGpuSupport(): Promise<boolean> {
  if (cachedWebGpuSupport !== null) return cachedWebGpuSupport;
  try {
    if (typeof navigator !== "undefined" && "gpu" in navigator && navigator.gpu) {
      const adapter = await navigator.gpu.requestAdapter();
      cachedWebGpuSupport = !!adapter;
      return cachedWebGpuSupport;
    }
  } catch (err) {
    console.warn("[bgRemovalWorker] WebGPU adapter request error:", err);
  }
  cachedWebGpuSupport = false;
  return false;
}

/**
 * Builds the configuration object for @imgly/background-removal.
 */
function buildConfig(
  model: ModelType,
  device: "cpu" | "gpu",
  onProgress: (event: ProgressEvent) => void
) {
  return {
    publicPath: "https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/",
    device,
    model,
    output: {
      format: "image/png" as const,
      quality: 0.85,
    },
    progress: (key: string, current: number, total: number) => {
      let stage: "download" | "inference" | "init" = "init";
      let message = "Iniciando procesamiento de imagen...";
      let percent = 0;

      if (key.includes("fetch")) {
        stage = "download";
        percent = total > 0 ? Math.round((current / total) * 100) : 0;
        const currentMb = (current / (1024 * 1024)).toFixed(1);
        const totalMb = total > 0 ? (total / (1024 * 1024)).toFixed(1) : "?";
        message = `Descargando pesos (${currentMb} MB / ${totalMb} MB)...`;
      } else if (key.includes("compute")) {
        stage = "inference";
        if (key.includes("decode")) {
          percent = 15;
          message = "Decodificando imagen y preparando tensores...";
        } else if (key.includes("inference")) {
          percent = 45;
          message = "Ejecutando red neuronal (esto puede demorar).";
        } else if (key.includes("mask")) {
          percent = 75;
          message = "Generando máscara alfa y refinando bordes...";
        } else if (key.includes("encode")) {
          percent = current >= total ? 100 : 90;
          message = current >= total ? "¡Recorte completado!" : "Codificando PNG transparente...";
        } else {
          percent = total > 0 ? Math.round((current / total) * 100) : 50;
          message = "Procesando silueta con IA...";
        }
      }

      onProgress({
        key,
        current,
        total,
        percent,
        stage,
        message,
      });
    },
  };
}

/**
 * Preloads the model into cache with WebGPU priority and graceful CPU fallback.
 */
async function preloadWithFallback(
  model: ModelType,
  onProgress: (event: ProgressEvent) => void
): Promise<void> {
  const hasGpu = await checkWebGpuSupport();
  const initialDevice: "gpu" | "cpu" = hasGpu ? "gpu" : "cpu";
  const { preload } = await getImgly();

  try {
    const config = buildConfig(model, initialDevice, onProgress);
    await preload(config);
  } catch (err: any) {
    if (initialDevice === "gpu") {
      console.warn("[bgRemovalWorker] WebGPU preload failed, falling back to CPU:", err);
      const cpuConfig = buildConfig(model, "cpu", onProgress);
      await preload(cpuConfig);
      return;
    }
    throw err;
  }
}

/**
 * Executes background removal with WebGPU priority and automatic CPU fallback.
 */
async function removeWithFallback(
  imageBlob: Blob,
  model: ModelType,
  onProgress: (event: ProgressEvent) => void
): Promise<Blob> {
  const hasGpu = await checkWebGpuSupport();
  const initialDevice: "gpu" | "cpu" = hasGpu ? "gpu" : "cpu";
  const { removeBackground } = await getImgly();

  try {
    const config = buildConfig(model, initialDevice, onProgress);
    return await removeBackground(imageBlob, config);
  } catch (err: any) {
    if (initialDevice === "gpu") {
      console.warn("[bgRemovalWorker] WebGPU inference failed, retrying on CPU WASM:", err);
      onProgress({
        key: "fallback:cpu",
        current: 0,
        total: 1,
        percent: 0,
        stage: "init",
        message: "WebGPU no disponible para esta operación. Reintentando con CPU (WASM)...",
      });
      const cpuConfig = buildConfig(model, "cpu", onProgress);
      return await removeBackground(imageBlob, cpuConfig);
    }
    throw err;
  }
}

/**
 * Decodes the imgly PNG inside the worker and extracts only its alpha channel
 * as a transferable mask, so the main thread never pays a full-res decode or
 * a `getImageData` readback for the AI result.
 */
async function extractAlphaMask(
  blob: Blob
): Promise<{ mask: Uint8Array; width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  try {
    const width = bitmap.width;
    const height = bitmap.height;
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("No se pudo crear el lienzo para extraer la máscara.");

    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, width, height).data;
    const mask = new Uint8Array(width * height);

    for (let i = 0; i < mask.length; i++) {
      mask[i] = data[i * 4 + 3];
    }

    return { mask, width, height };
  } finally {
    bitmap.close();
  }
}

// ── Worker Message Handler ──
self.addEventListener("message", async (e: MessageEvent<BgWorkerInMessage>) => {
  const data = e.data;
  if (!data || typeof data !== "object") return;

  switch (data.type) {
    case "INIT": {
      const hasWebGpu = await checkWebGpuSupport();
      self.postMessage({ type: "READY", hasWebGpu } as BgWorkerOutMessage);
      break;
    }

    case "PRELOAD": {
      try {
        await preloadWithFallback(data.model, (event) => {
          self.postMessage({ type: "PROGRESS", event } as BgWorkerOutMessage);
        });
        self.postMessage({ type: "PRELOAD_DONE", model: data.model } as BgWorkerOutMessage);
      } catch (err: any) {
        self.postMessage({
          type: "ERROR",
          error: err?.message || "Error al pre-cargar modelo en caché",
        } as BgWorkerOutMessage);
      }
      break;
    }

    case "REMOVE": {
      const { id, imageBlob, model } = data;
      try {
        const resultBlob = await removeWithFallback(imageBlob, model, (event) => {
          self.postMessage({ type: "PROGRESS", id, event } as BgWorkerOutMessage);
        });
        const { mask, width, height } = await extractAlphaMask(resultBlob);
        (
          self as unknown as {
            postMessage: (message: unknown, transfer?: Transferable[]) => void;
          }
        ).postMessage({ type: "RESULT", id, mask, width, height } as BgWorkerOutMessage, [
          mask.buffer,
        ]);
      } catch (err: any) {
        self.postMessage({
          type: "ERROR",
          id,
          error: err?.message || "Error al remover fondo",
        } as BgWorkerOutMessage);
      }
      break;
    }
  }
});
