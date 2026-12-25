/**
 * Dedicated Web Worker for SlimSAM-77 point-prompted segmentation.
 *
 * Design notes:
 *   - Reuses the exact same runtime stack as the BiRefNet worker:
 *     `@huggingface/transformers` (which bundles its own `onnxruntime-web`)
 *     loaded lazily with `import()` only when the user asks for the model.
 *   - The browser Cache API (`transformers-cache`) is shared with BiRefNet,
 *     so weights are downloaded on demand and survive page reloads.
 *   - The vision encoder runs once per image. Its embeddings stay in memory
 *     inside this worker, so every click only executes the small
 *     prompt-encoder/mask-decoder graph (milliseconds).
 *   - The resulting mask is returned at the *original* image resolution.
 */

import type {
  SlimSamEmbedResult,
  SlimSamErrorCode,
  SlimSamInMessage,
  SlimSamLoadResult,
  SlimSamOutMessage,
  SlimSamProgress,
  SlimSamSegmentResult,
} from "./slimsam.protocol";

const MODEL_ID = "Xenova/slimsam-77-uniform";
const CACHE_NAME = "transformers-cache";
const VISION_FILE = "onnx/vision_encoder_quantized.onnx";
const DECODER_FILE = "onnx/prompt_encoder_mask_decoder_quantized.onnx";

const REQUIRED_CACHE_FILES: Array<{ file: string; minBytes: number }> = [
  { file: "config.json", minBytes: 1 },
  { file: "preprocessor_config.json", minBytes: 1 },
  { file: VISION_FILE, minBytes: 4_000_000 },
  { file: DECODER_FILE, minBytes: 2_000_000 },
];

type ProgressSink = (progress: SlimSamProgress) => void;

interface ImageEmbeddings {
  image_embeddings: any;
  image_positional_embeddings: any;
  originalSize: [number, number];
  reshapedSize: [number, number];
  width: number;
  height: number;
}

class SlimSamWorkerError extends Error {
  code: SlimSamErrorCode;

  constructor(message: string, code: SlimSamErrorCode = "unknown") {
    super(message);
    this.name = "SlimSamWorkerError";
    this.code = code;
  }
}

let transformersPromise: Promise<any> | null = null;
let samModel: any = null;
let samProcessor: any = null;
let loadPromise: Promise<SlimSamLoadResult> | null = null;

/** Image embeddings cached by `imageKey` (at most two images are kept). */
const embeddings = new Map<string, ImageEmbeddings>();
let embedPromise: Promise<SlimSamEmbedResult> | null = null;
let embedKey: string | null = null;

function post(message: SlimSamOutMessage, transfer: Transferable[] = []): void {
  (
    self as unknown as {
      postMessage: (message: unknown, transfer?: Transferable[]) => void;
    }
  ).postMessage(message, transfer);
}

function modelFileUrl(file: string): string {
  return `https://huggingface.co/${MODEL_ID}/resolve/main/${file}`;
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
 * Loads transformers.js only when the user actually asks for the model.
 * Its bundled onnxruntime-web build resolves its own WASM runtime from the
 * matching CDN version, exactly like the BiRefNet worker does.
 */
function getTransformers(): Promise<any> {
  if (!transformersPromise) {
    transformersPromise = import("@huggingface/transformers").then((tf) => {
      tf.env.allowLocalModels = false;
      tf.env.allowRemoteModels = true;
      tf.env.useBrowserCache = true;
      tf.env.cacheKey = CACHE_NAME;
      return tf;
    });
  }
  return transformersPromise;
}

/**
 * Verifies that every required file is really present in the Cache API.
 * We avoid reporting "cached" for empty/corrupted entries.
 */
async function isModelCached(): Promise<boolean> {
  if (typeof caches === "undefined") return false;

  try {
    const cache = await caches.open(CACHE_NAME);

    for (const { file, minBytes } of REQUIRED_CACHE_FILES) {
      const response = await cache.match(modelFileUrl(file));
      if (!response) return false;

      const headerLength = Number(response.headers.get("content-length"));
      if (Number.isFinite(headerLength) && headerLength > 0) {
        if (headerLength < minBytes) return false;
        continue;
      }

      // Some browsers/proxies strip content-length: fall back to the stored
      // blob size. This reads from disk only, never from the network.
      const blob = await response.clone().blob();
      if (blob.size < minBytes) return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Maps transformers.js progress events to the UI protocol.
 * `progress_total` already aggregates every file, so the percentage is real.
 */
function createProgressReporter(sink: ProgressSink) {
  let currentFile: string | undefined;

  return (info: any) => {
    if (!info || typeof info !== "object") return;

    if (info.file) currentFile = info.file;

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
        message: `Descargando SlimSAM-77 (${formatMb(loaded)} / ${formatMb(total)})...`,
      });
    }
  };
}

async function ensureLoaded(sink: ProgressSink): Promise<SlimSamLoadResult> {
  if (samModel && samProcessor) {
    return { cached: await isModelCached(), device: "wasm" };
  }

  if (loadPromise) return loadPromise;

  loadPromise = (async (): Promise<SlimSamLoadResult> => {
    const cachedBeforeLoad = await isModelCached();

    sink({
      phase: cachedBeforeLoad ? "init" : "download",
      percent: cachedBeforeLoad ? 5 : 0,
      loaded: 0,
      total: 0,
      message: cachedBeforeLoad
        ? "Pesos en caché. Cargando SlimSAM-77 en memoria..."
        : "Iniciando descarga de SlimSAM-77 (~14 MB)...",
    });

    const tf = await getTransformers();
    const reportProgress = createProgressReporter(sink);

    const [model, processor] = await Promise.all([
      tf.SamModel.from_pretrained(MODEL_ID, {
        device: "wasm",
        dtype: {
          vision_encoder: "q8",
          prompt_encoder_mask_decoder: "q8",
        },
        progress_callback: (info: any) => reportProgress(info),
      }),
      tf.AutoProcessor.from_pretrained(MODEL_ID),
    ]);

    samModel = model;
    samProcessor = processor;

    sink({
      phase: "init",
      percent: 100,
      loaded: 0,
      total: 0,
      message: "SlimSAM-77 listo en memoria.",
    });

    return { cached: await isModelCached(), device: "wasm" };
  })().finally(() => {
    loadPromise = null;
  });

  return loadPromise;
}

/**
 * Runs the vision encoder once per image and keeps its embeddings in memory.
 * Only the two most recent images are retained to bound RAM usage.
 */
async function embedImage(
  imageKey: string,
  imageBlob: Blob,
  sink: ProgressSink
): Promise<SlimSamEmbedResult> {
  const cached = embeddings.get(imageKey);
  if (cached) {
    return { width: cached.width, height: cached.height };
  }

  if (embedPromise) {
    if (embedKey === imageKey) return embedPromise;
    await embedPromise.catch(() => undefined);
  }

  if (!samModel || !samProcessor) {
    throw new SlimSamWorkerError("SlimSAM-77 no está cargado en memoria.", "load");
  }

  embedKey = imageKey;
  embedPromise = (async (): Promise<SlimSamEmbedResult> => {
    sink({
      phase: "encode",
      percent: 5,
      loaded: 0,
      total: 0,
      message: "Preparando la imagen...",
    });

    const tf = await getTransformers();
    const bitmap = await createImageBitmap(imageBlob);
    const width = bitmap.width;
    const height = bitmap.height;

    let imageData: ImageData;
    try {
      const offscreen = new OffscreenCanvas(width, height);
      const ctx = offscreen.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        throw new SlimSamWorkerError(
          "No se pudo crear el lienzo para preparar la imagen.",
          "encode"
        );
      }
      ctx.drawImage(bitmap, 0, 0);
      imageData = ctx.getImageData(0, 0, width, height);
    } finally {
      bitmap.close();
    }

    const rawImage = new tf.RawImage(imageData.data, width, height, 4);
    const inputs = await samProcessor(rawImage);

    sink({
      phase: "encode",
      percent: 25,
      loaded: 0,
      total: 0,
      message: "Calculando embeddings de la imagen...",
    });

    const { image_embeddings, image_positional_embeddings } =
      await samModel.get_image_embeddings({ pixel_values: inputs.pixel_values });

    const record: ImageEmbeddings = {
      image_embeddings,
      image_positional_embeddings,
      originalSize: inputs.original_sizes[0],
      reshapedSize: inputs.reshaped_input_sizes[0],
      width,
      height,
    };

    // Bound memory: keep only the two most recent images.
    while (embeddings.size >= 2) {
      const oldest = embeddings.keys().next().value;
      if (oldest === undefined) break;
      embeddings.delete(oldest);
    }
    embeddings.set(imageKey, record);

    sink({
      phase: "encode",
      percent: 100,
      loaded: 0,
      total: 0,
      message: "Imagen lista. Haz clic sobre un objeto.",
    });

    return { width, height };
  })().finally(() => {
    if (embedKey === imageKey) {
      embedPromise = null;
      embedKey = null;
    }
  });

  return embedPromise;
}

/**
 * Bilinearly samples the unpadded region of raw 256×256 SAM logits into a fast
 * binary preview mask for live hover feedback (no `post_process_masks` call).
 */
function buildPreviewMaskFromLogits(
  logits: Float32Array,
  logitW: number,
  logitH: number,
  reshapedSize: [number, number],
  padSize: number,
  outW: number,
  outH: number
): Uint8Array {
  const validW = Math.min(logitW, Math.max(1, (reshapedSize[1] / padSize) * logitW));
  const validH = Math.min(logitH, Math.max(1, (reshapedSize[0] / padSize) * logitH));
  const maxCoordX = Math.max(0, validW - 1);
  const maxCoordY = Math.max(0, validH - 1);
  const maxIdxX = Math.min(logitW - 1, Math.max(0, Math.ceil(validW) - 1));
  const maxIdxY = Math.min(logitH - 1, Math.max(0, Math.ceil(validH) - 1));

  const scaleX = validW / Math.max(1, outW);
  const scaleY = validH / Math.max(1, outH);
  const mask = new Uint8Array(outW * outH);

  for (let y = 0; y < outH; y++) {
    const gy = (y + 0.5) * scaleY - 0.5;
    const cy = gy < 0 ? 0 : gy > maxCoordY ? maxCoordY : gy;
    const y0 = cy | 0;
    const y1 = y0 < maxIdxY ? y0 + 1 : y0;
    const fy = cy - y0;
    const r0 = y0 * logitW;
    const r1 = y1 * logitW;
    const dstRow = y * outW;

    for (let x = 0; x < outW; x++) {
      const gx = (x + 0.5) * scaleX - 0.5;
      const cx = gx < 0 ? 0 : gx > maxCoordX ? maxCoordX : gx;
      const x0 = cx | 0;
      const x1 = x0 < maxIdxX ? x0 + 1 : x0;
      const fx = cx - x0;

      const v00 = logits[r0 + x0];
      const v10 = logits[r0 + x1];
      const v01 = logits[r1 + x0];
      const v11 = logits[r1 + x1];
      const top = v00 + (v10 - v00) * fx;
      const bot = v01 + (v11 - v01) * fx;
      mask[dstRow + x] = top + (bot - top) * fy > 0 ? 255 : 0;
    }
  }

  return mask;
}

/**
 * Runs only the prompt encoder + mask decoder for a single click.
 * Returns raw un-thresholded 256×256 Float32 logits for full refinement, or a
 * capped binary preview mask for live hover feedback.
 */
async function segmentPoint(
  imageKey: string,
  x: number,
  y: number,
  sink: ProgressSink,
  preview = false
): Promise<SlimSamSegmentResult> {
  const record = embeddings.get(imageKey);
  if (!record) {
    throw new SlimSamWorkerError(
      "La imagen todavía no tiene embeddings. Espera a que termine la preparación.",
      "encode"
    );
  }

  if (!samModel || !samProcessor) {
    throw new SlimSamWorkerError("SlimSAM-77 no está cargado en memoria.", "load");
  }

  const tf = await getTransformers();

  const px = Math.min(Math.max(0, x), record.width - 1);
  const py = Math.min(Math.max(0, y), record.height - 1);

  sink({
    phase: "decode",
    percent: 20,
    loaded: 0,
    total: 0,
    message: preview ? "Detectando el objeto..." : "Segmentando el objeto seleccionado...",
  });

  const inputPoints = samProcessor.reshape_input_points(
    [[[px, py]]],
    [record.originalSize],
    [record.reshapedSize]
  );
  const inputLabels = new tf.Tensor("int64", BigInt64Array.from([1n]), [1, 1, 1]);

  const outputs = await samModel({
    image_embeddings: record.image_embeddings,
    image_positional_embeddings: record.image_positional_embeddings,
    input_points: inputPoints,
    input_labels: inputLabels,
  });

  const scores: Float32Array = outputs.iou_scores.data;
  let best = 0;
  for (let i = 1; i < scores.length; i++) {
    if (scores[i] > scores[best]) best = i;
  }
  const score = Number(scores[best]) || 0;

  // pred_masks: [batch=1, point_batch=1, 3, 256, 256]
  const predDims: number[] = outputs.pred_masks.dims;
  const logitH = predDims[predDims.length - 2] ?? 256;
  const logitW = predDims[predDims.length - 1] ?? 256;
  const maskSize = logitW * logitH;
  const allLogits = outputs.pred_masks.data as Float32Array;
  const offset = best * maskSize;
  const logits = new Float32Array(allLogits.subarray(offset, offset + maskSize));

  // Dispose temporary ONNX tensors immediately
  inputPoints?.dispose?.();
  inputLabels?.dispose?.();
  outputs.pred_masks?.dispose?.();
  outputs.iou_scores?.dispose?.();

  const PAD_SIZE = 1024;

  if (preview) {
    const PREVIEW_MAX_SIDE = 640;
    const scale = Math.min(
      1,
      PREVIEW_MAX_SIDE / Math.max(record.width, record.height)
    );
    const outWidth = Math.max(1, Math.round(record.width * scale));
    const outHeight = Math.max(1, Math.round(record.height * scale));
    const mask = buildPreviewMaskFromLogits(
      logits,
      logitW,
      logitH,
      record.reshapedSize,
      PAD_SIZE,
      outWidth,
      outHeight
    );

    sink({
      phase: "decode",
      percent: 100,
      loaded: 0,
      total: 0,
      message: "Vista previa lista.",
    });

    return {
      mask,
      width: outWidth,
      height: outHeight,
      score,
    };
  }

  sink({
    phase: "decode",
    percent: 100,
    loaded: 0,
    total: 0,
    message: "Logits listos para refinar.",
  });

  return {
    logits,
    logitWidth: logitW,
    logitHeight: logitH,
    reshapedSize: [record.reshapedSize[0], record.reshapedSize[1]],
    padSize: PAD_SIZE,
    width: record.width,
    height: record.height,
    score,
  };
}

async function releaseModel(): Promise<void> {
  const model = samModel;
  samModel = null;
  samProcessor = null;
  embeddings.clear();
  embedPromise = null;
  embedKey = null;

  if (model && typeof model.dispose === "function") {
    try {
      await model.dispose();
    } catch (err) {
      console.warn("[slimsamWorker] Error liberando el modelo:", err);
    }
  }
}

function postError(id: string, err: unknown, fallbackCode: SlimSamErrorCode): void {
  const isKnown = err instanceof SlimSamWorkerError;
  const message =
    err instanceof Error ? err.message : "Error desconocido durante la segmentación.";

  post({
    type: "ERROR",
    id,
    error: message,
    code: isKnown ? err.code : fallbackCode,
  });
}

async function handleMessage(message: SlimSamInMessage): Promise<void> {
  switch (message.type) {
    case "LOAD": {
      const sink: ProgressSink = (progress) => {
        post({ type: "PROGRESS", id: message.id, progress });
      };

      try {
        const result = await ensureLoaded(sink);
        post({ type: "READY", id: message.id, ...result });
      } catch (err) {
        postError(message.id, err, "load");
      }
      break;
    }

    case "EMBED": {
      const sink: ProgressSink = (progress) => {
        post({ type: "PROGRESS", id: message.id, progress });
      };

      try {
        const result = await embedImage(message.imageKey, message.imageBlob, sink);
        post({ type: "EMBEDDED", id: message.id, ...result });
      } catch (err) {
        postError(message.id, err, "encode");
      }
      break;
    }

    case "SEGMENT": {
      const sink: ProgressSink = (progress) => {
        post({ type: "PROGRESS", id: message.id, progress });
      };

      try {
        const result = await segmentPoint(
          message.imageKey,
          message.x,
          message.y,
          sink,
          message.preview ?? false
        );
        const transfers: Transferable[] = [];
        if (result.mask) transfers.push(result.mask.buffer);
        if (result.logits) transfers.push(result.logits.buffer);
        post({ type: "MASK", id: message.id, ...result }, transfers);
      } catch (err) {
        postError(message.id, err, "decode");
      }
      break;
    }

    case "RELEASE": {
      await releaseModel();
      post({ type: "RELEASED", id: message.id });
      break;
    }
  }
}

// Serialize every request so an encoder run can never be interleaved with a
// decoder run (or with a RELEASE) inside this worker.
let queue: Promise<void> = Promise.resolve();

self.addEventListener("message", (event: MessageEvent<SlimSamInMessage>) => {
  const message = event.data;
  if (!message || typeof message !== "object") return;

  queue = queue
    .then(() => handleMessage(message))
    .catch((err) => {
      console.error("[slimsamWorker] Unexpected error:", err);
    });
});
