/**
 * ─────────────────────────────────────────────────────────────────
 * Web Worker for running @jsquash WASM image compression off the main thread.
 * ─────────────────────────────────────────────────────────────────
 */
import { runPipeline } from "../codecs/pipeline";

export interface CompressionWorkerTask {
  id: string;
  bitmap?: ImageBitmap;
  width?: number;
  height?: number;
  buffer?: ArrayBuffer;
  format: string;
  quality: number;
  options?: Record<string, any>;
}

export interface CompressionWorkerResponse {
  id: string;
  success: boolean;
  resultBuffer?: ArrayBuffer;
  type?: string;
  outputWidth?: number;
  outputHeight?: number;
  error?: string;
}

const handleCompressionMessage = async (e: MessageEvent<CompressionWorkerTask>) => {
  // Validate that this is a valid compression task
  if (!e.data || typeof e.data !== "object" || !e.data.id) {
    return;
  }

  const { id, bitmap, width, height, buffer, format, quality, options = {} } = e.data;

  try {
    let imageData: ImageData;

    if (bitmap) {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("No se pudo obtener contexto 2D de OffscreenCanvas en el Worker");
      }
      ctx.drawImage(bitmap, 0, 0);
      imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      bitmap.close(); // Cleanly releases GPU VRAM texture off the main thread
    } else if (buffer && width && height) {
      const data = new Uint8ClampedArray(buffer);
      imageData = new ImageData(data, width, height);
    } else {
      throw new Error("Datos de imagen no proporcionados para compresión");
    }

    const { resultBuffer, mimeType, width: outputWidth, height: outputHeight } =
      await runPipeline(imageData, format, quality, options);

    (self as any).postMessage(
      {
        id,
        success: true,
        resultBuffer,
        type: mimeType,
        outputWidth,
        outputHeight,
      } as CompressionWorkerResponse,
      [resultBuffer]
    );
  } catch (err: any) {
    if (bitmap) {
      try {
        bitmap.close();
      } catch {}
    }
    (self as any).postMessage({
      id,
      success: false,
      error: err?.message || "Error al comprimir con WASM",
    } as CompressionWorkerResponse);
  }
};

// Primary event listener
self.addEventListener("message", (handleCompressionMessage as unknown) as EventListener);

// Shield self.onmessage so internal sub-package worker listeners cannot hijack execution
try {
  let customOnMessage: any = null;
  Object.defineProperty(self, "onmessage", {
    get() {
      return customOnMessage;
    },
    set(fn) {
      customOnMessage = fn;
    },
    configurable: true,
  });
} catch {
  self.onmessage = handleCompressionMessage as any;
}

