/**
 * Dedicated Web Worker for BiRefNet Lite (ONNX / WebGPU).
 *
 * Everything heavy happens off the main thread:
 *   - Lazy, on-demand download of the model (never on page load).
 *   - `@huggingface/transformers` + `onnxruntime-web` loaded with `import()`.
 *   - WebGPU only (fp16). The main thread falls back to ISNet FP16 when the
 *     device does not expose WebGPU + `shader-f16`, or when loading/inference
 *     fails.
 *   - PNG composition at the original resolution inside the worker.
 *
 * The browser Cache API is used by transformers.js (`transformers-cache`),
 * so a second load reads the weights locally instead of re-downloading them.
 */

import type {
  BiRefNetCapabilities,
  BiRefNetErrorCode,
  BiRefNetInMessage,
  BiRefNetLoadResult,
  BiRefNetOutMessage,
  BiRefNetProgress,
  BiRefNetResult,
} from "./birefnet.protocol";

const CACHE_NAME = "transformers-cache";
const ONNX_FILE = "onnx/model_fp16.onnx";
const REQUIRED_CACHE_FILES = ["config.json", "preprocessor_config.json", ONNX_FILE];

type ProgressSink = (progress: BiRefNetProgress) => void;

class BiRefNetWorkerError extends Error {
  code: BiRefNetErrorCode;
  fallbackRecommended: boolean;

  constructor(
    message: string,
    code: BiRefNetErrorCode = "unknown",
    fallbackRecommended = false
  ) {
    super(message);
    this.name = "BiRefNetWorkerError";
    this.code = code;
    this.fallbackRecommended = fallbackRecommended;
  }
}

let transformersPromise: Promise<any> | null = null;
let pipelineInstance: any = null;
let loadedModel: string | null = null;
let loadPromise: Promise<BiRefNetLoadResult> | null = null;
let capabilitiesPromise: Promise<BiRefNetCapabilities> | null = null;

function post(message: BiRefNetOutMessage, transfer: Transferable[] = []): void {
  (
    self as unknown as {
      postMessage: (message: unknown, transfer?: Transferable[]) => void;
    }
  ).postMessage(message, transfer);
}

function modelFileUrl(model: string, file: string): string {
  return `https://huggingface.co/${model}/resolve/main/${file}`;
}

function friendlyFile(file?: string): string {
  if (!file) return "archivo del modelo";
  const parts = file.split("/");
  return parts[parts.length - 1] || file;
}

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Resolves capabilities inside the worker. Results are cached for the
 * lifetime of the worker because adapter support does not change.
 *
 * The adapter is requested exactly like @huggingface/transformers does it
 * internally (`requestAdapter()` with no options) so our verdict matches the
 * library's own fp16 check. `powerPreference: "high-performance"` is only a
 * fallback: on devices with a single (integrated/mobile) GPU that request
 * can return `null` even though a perfectly usable adapter exists.
 */
function detectCapabilities(): Promise<BiRefNetCapabilities> {
  if (!capabilitiesPromise) {
    capabilitiesPromise = (async (): Promise<BiRefNetCapabilities> => {
      try {
        const gpu = (navigator as any)?.gpu;
        if (!gpu || typeof gpu.requestAdapter !== "function") {
          return { webgpu: false, shaderF16: false, reason: "no-gpu-api" };
        }

        const attempts: unknown[] = [
          undefined,
          { powerPreference: "high-performance" },
        ];

        let adapter: any = null;
        let lastError: unknown = null;
        for (const options of attempts) {
          try {
            adapter = await gpu.requestAdapter(options);
          } catch (err) {
            lastError = err;
            adapter = null;
          }
          if (adapter) break;
        }

        if (!adapter) {
          return {
            webgpu: false,
            shaderF16: false,
            reason: lastError ? "error" : "no-adapter",
          };
        }

        const info = (adapter as any).info as
          | {
              vendor?: string;
              architecture?: string;
              description?: string;
            }
          | undefined;
        const adapterDescription =
          info?.description ||
          [info?.vendor, info?.architecture].filter(Boolean).join(" ") ||
          undefined;

        const shaderF16 = adapter.features?.has?.("shader-f16") === true;

        if (!shaderF16) {
          console.warn(
            "[birefnetWorker] WebGPU disponible pero sin shader-f16:",
            adapterDescription || "(sin descripción del adaptador)",
          );
        }

        return {
          webgpu: true,
          shaderF16,
          reason: shaderF16 ? undefined : "no-shader-f16",
          adapterDescription,
        };
      } catch (err) {
        console.warn("[birefnetWorker] No se pudo consultar WebGPU:", err);
        return { webgpu: false, shaderF16: false, reason: "error" };
      }
    })();
  }
  return capabilitiesPromise;
}

/**
 * Verifies that every required file is really present in the Cache API.
 * We read the small config JSON and check the stored content-length of the
 * weights, so an empty/corrupted entry is never reported as "cached".
 */
async function isModelCached(model: string): Promise<boolean> {
  if (typeof caches === "undefined") return false;

  try {
    const cache = await caches.open(CACHE_NAME);
    const configResponse = await cache.match(modelFileUrl(model, "config.json"));
    if (!configResponse) return false;

    const config = await configResponse
      .clone()
      .json()
      .catch(() => null);
    if (!config || typeof config !== "object" || !config.model_type) return false;

    for (const file of REQUIRED_CACHE_FILES) {
      const response = await cache.match(modelFileUrl(model, file));
      if (!response) return false;

      const length = Number(response.headers.get("content-length"));
      if (!Number.isFinite(length) || length <= 0) return false;
      if (file === ONNX_FILE && length < 1_000_000) return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Loads transformers.js only when the user actually asks for the model.
 * Its bundled onnxruntime-web build resolves its own WASM runtime from the
 * matching CDN version, so no `wasmPaths` override is needed here.
 */
function getTransformers(): Promise<any> {
  if (!transformersPromise) {
    transformersPromise = import("@huggingface/transformers").then((tf) => {
      tf.env.allowLocalModels = false;
      tf.env.allowRemoteModels = true;
      tf.env.useBrowserCache = true;
      tf.env.cacheKey = CACHE_NAME;

      // No se sobrescriben `env.backends.onnx.wasm.wasmPaths`: transformers.js
      // ya apunta por defecto al CDN de jsDelivr con la versión exacta del
      // ORT empaquetado junto a la librería (1.31.x, archivos `.asyncify`),
      // que es la pareja JS/WASM que la sesión WebGPU espera. Forzar los
      // archivos `.jsep` de otra generación rompería esa correspondencia.

      return tf;
    });
  }
  return transformersPromise;
}

/**
 * Maps transformers.js progress events to the UI protocol.
 * `progress_total` already aggregates every file (config + preprocessor +
 * weights) using the metadata sizes, so the percentage is real download
 * progress and not a per-file loop.
 */
function createProgressReporter(sink: ProgressSink) {
  let currentFile: string | undefined;

  return (info: any, loadingFromCache: boolean) => {
    if (!info || typeof info !== "object") return;

    if (info.file) currentFile = info.file;

    if (loadingFromCache) {
      if (info.status === "initiate") {
        sink({
          phase: "init",
          percent: 6,
          loaded: 0,
          total: 0,
          file: currentFile,
          message: `Cargando ${friendlyFile(currentFile)} desde la caché...`,
        });
      }
      return;
    }

    if (info.status === "initiate" || info.status === "download") {
      sink({
        phase: "download",
        percent: 1,
        loaded: Number(info.loaded) || 0,
        total: Number(info.total) || 0,
        file: currentFile,
        message: `Descargando ${friendlyFile(currentFile)}...`,
      });
      return;
    }

    if (info.status === "progress_total") {
      const loaded = Number(info.loaded) || 0;
      const total = Number(info.total) || 0;
      const percent =
        total > 0 ? Math.min(98, Math.max(1, Math.round((loaded / total) * 100))) : 1;

      sink({
        phase: "download",
        percent,
        loaded,
        total,
        file: currentFile,
        message: `Descargando modelo (${formatMb(loaded)} / ${formatMb(total)})...`,
      });
    }
  };
}

async function releasePipeline(): Promise<void> {
  const current = pipelineInstance;
  pipelineInstance = null;
  loadedModel = null;

  if (current && typeof current.dispose === "function") {
    try {
      await current.dispose();
    } catch (err) {
      console.warn("[birefnetWorker] Error liberando el modelo:", err);
    }
  }
}

/**
 * Ensures exactly one pipeline is alive. Concurrent LOAD requests share the
 * same promise, so a double click can never start two downloads.
 */
function ensureLoaded(
  model: string,
  sink: ProgressSink
): Promise<BiRefNetLoadResult> {
  if (pipelineInstance && loadedModel === model) {
    return isModelCached(model).then((cached) => ({
      model,
      cached,
      device: "webgpu" as const,
    }));
  }

  if (loadPromise) return loadPromise;

  loadPromise = (async (): Promise<BiRefNetLoadResult> => {
    // A single model may live in memory at a time.
    if (pipelineInstance) await releasePipeline();

    const capabilities = await detectCapabilities();
    if (!capabilities.webgpu) {
      throw new BiRefNetWorkerError(
        "WebGPU no está disponible en este navegador.",
        "unsupported",
        true
      );
    }
    if (!capabilities.shaderF16) {
      throw new BiRefNetWorkerError(
        "La GPU no soporta shader-f16 (requerido por BiRefNet lite).",
        "unsupported",
        true
      );
    }

    const cachedBeforeLoad = await isModelCached(model);
    sink({
      phase: cachedBeforeLoad ? "init" : "download",
      percent: cachedBeforeLoad ? 5 : 0,
      loaded: 0,
      total: 0,
      message: cachedBeforeLoad
        ? "Pesos en caché. Cargando el modelo en memoria..."
        : "Iniciando descarga de BiRefNet lite (~115 MB)...",
    });

    const tf = await getTransformers();
    const reportProgress = createProgressReporter(sink);

    const instance = await tf.pipeline("background-removal", model, {
      device: "webgpu",
      dtype: "fp16",
      progress_callback: (info: any) => reportProgress(info, cachedBeforeLoad),
    });

    pipelineInstance = instance;
    loadedModel = model;

    const verifiedCache = await isModelCached(model);
    sink({
      phase: "init",
      percent: 100,
      loaded: 0,
      total: 0,
      message: "Modelo listo en memoria.",
    });

    return { model, cached: verifiedCache, device: "webgpu" };
  })().finally(() => {
    loadPromise = null;
  });

  return loadPromise;
}

async function processImage(
  imageBlob: Blob,
  sink: ProgressSink
): Promise<BiRefNetResult> {
  if (!pipelineInstance) {
    throw new BiRefNetWorkerError(
      "El modelo no está cargado en memoria.",
      "load",
      true
    );
  }

  sink({
    phase: "init",
    percent: 5,
    loaded: 0,
    total: 0,
    message: "Decodificando imagen en el worker...",
  });

  const bitmap = await createImageBitmap(imageBlob);

  try {
    const width = bitmap.width;
    const height = bitmap.height;

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new BiRefNetWorkerError(
        "No se pudo crear el lienzo de composición.",
        "inference",
        true
      );
    }

    ctx.drawImage(bitmap, 0, 0);
    const imageData = ctx.getImageData(0, 0, width, height);

    const tf = await getTransformers();
    const input = new tf.RawImage(imageData.data, width, height, 4);

    sink({
      phase: "inference",
      percent: 30,
      loaded: 0,
      total: 0,
      message: "Ejecutando BiRefNet lite en WebGPU...",
    });

    const output = await pipelineInstance(input);

    sink({
      phase: "encode",
      percent: 92,
      loaded: 0,
      total: 0,
      message: "Extrayendo máscara alfa a resolución original...",
    });

    // Return the raw alpha channel (transferable) instead of encoding a PNG
    // here and decoding it again on the main thread.
    const outWidth = output.width ?? width;
    const outHeight = output.height ?? height;
    const channels = (output as any).channels ?? 4;
    const src = output.data as Uint8Array;
    const mask = new Uint8Array(outWidth * outHeight);

    for (let i = 0; i < mask.length; i++) {
      mask[i] = src[i * channels + 3] ?? 255;
    }

    return {
      mask,
      width: outWidth,
      height: outHeight,
    };
  } finally {
    bitmap.close();
  }
}

function postError(id: string, err: unknown, fallbackCode: BiRefNetErrorCode): void {
  const isKnown = err instanceof BiRefNetWorkerError;
  const message =
    err instanceof Error
      ? err.message
      : "Error desconocido durante la inferencia con BiRefNet lite.";

  post({
    type: "ERROR",
    id,
    error: message,
    code: isKnown ? err.code : fallbackCode,
    fallbackRecommended: isKnown ? err.fallbackRecommended : true,
  });
}

self.addEventListener("message", async (event: MessageEvent<BiRefNetInMessage>) => {
  const message = event.data;
  if (!message || typeof message !== "object") return;

  switch (message.type) {
    case "CHECK": {
      const capabilities = await detectCapabilities();
      post({ type: "CAPABILITIES", id: message.id, capabilities });
      break;
    }

    case "LOAD": {
      const sink: ProgressSink = (progress) => {
        post({ type: "PROGRESS", id: message.id, progress });
      };

      try {
        const result = await ensureLoaded(message.model, sink);
        post({ type: "READY", id: message.id, ...result });
      } catch (err) {
        postError(message.id, err, "load");
      }
      break;
    }

    case "PROCESS": {
      const sink: ProgressSink = (progress) => {
        post({ type: "PROGRESS", id: message.id, progress });
      };

      try {
        const result = await processImage(message.imageBlob, sink);
        post({ type: "RESULT", id: message.id, ...result }, [result.mask.buffer]);
      } catch (err) {
        postError(message.id, err, "inference");
      }
      break;
    }

    case "RELEASE": {
      await releasePipeline();
      post({ type: "RELEASED", id: message.id });
      break;
    }
  }
});
