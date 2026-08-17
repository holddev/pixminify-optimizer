/**
 * ─────────────────────────────────────────────────────────────────
 * Web Worker for running @jsquash WASM image compression off the main thread.
 * ─────────────────────────────────────────────────────────────────
 */
import { runPipeline } from "../codecs/pipeline";

export interface CompressionWorkerTask {
  id: string;
  width: number;
  height: number;
  buffer: ArrayBuffer;
  format: string;
  quality: number;
  options?: Record<string, any>;
}

export interface CompressionWorkerResponse {
  id: string;
  success: boolean;
  resultBuffer?: ArrayBuffer;
  type?: string;
  error?: string;
}

const handleCompressionMessage = async (e: MessageEvent<CompressionWorkerTask>) => {
  // Validate that this is a valid compression task
  if (!e.data || typeof e.data !== "object" || !e.data.id || !e.data.buffer) {
    return;
  }

  const { id, width, height, buffer, format, quality, options = {} } = e.data;

  try {
    const data = new Uint8ClampedArray(buffer);
    const imageData = new ImageData(data, width, height);

    const { resultBuffer, mimeType } = await runPipeline(
      imageData,
      format,
      quality,
      options
    );

    (self as any).postMessage(
      { id, success: true, resultBuffer, type: mimeType } as CompressionWorkerResponse,
      [resultBuffer]
    );
  } catch (err: any) {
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

