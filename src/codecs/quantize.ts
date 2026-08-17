import imagequantModuleFactory from "../../node_modules/@squoosh-kit/imagequant/dist/wasm/imagequant/imagequant.js";
import imagequantWasmUrl from "../../node_modules/@squoosh-kit/imagequant/dist/wasm/imagequant/imagequant.wasm?url";

export interface QuantizeOptions {
  enabled?: boolean;
  maxColors?: number;
  dither?: number;
  zx?: boolean | number;
}

let imagequantModulePromise: Promise<any> | null = null;

async function getImagequantModule() {
  if (!imagequantModulePromise) {
    imagequantModulePromise = (async () => {
      const resp = await fetch(imagequantWasmUrl);
      const wasmBinary = await resp.arrayBuffer();
      return imagequantModuleFactory({
        noInitialRun: true,
        wasmBinary,
      });
    })();
  }
  return imagequantModulePromise;
}

export async function quantizePalette(
  imageData: ImageData,
  options?: QuantizeOptions
): Promise<ImageData> {
  if (!options?.enabled) {
    return imageData;
  }

  try {
    const module = await getImagequantModule();
    const numColors = Math.max(2, Math.min(256, Number(options.maxColors ?? 256)));
    const dither = Math.max(0, Math.min(1, Number(options.dither ?? 1.0)));
    const zx = Boolean(options.zx && Number(options.zx) > 0);

    const rawData = new Uint8Array(
      imageData.data.buffer,
      imageData.data.byteOffset,
      imageData.data.length
    );

    const result = zx
      ? module.zx_quantize(rawData, imageData.width, imageData.height, dither)
      : module.quantize(rawData, imageData.width, imageData.height, numColors, dither);

    if (result) {
      return new ImageData(
        new Uint8ClampedArray(result.buffer, result.byteOffset, result.length),
        imageData.width,
        imageData.height
      );
    }
  } catch (error) {
    console.warn("[Quantize] Quantization failed, proceeding without quantization:", error);
  }

  return imageData;
}
