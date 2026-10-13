import {
  selectedImageId,
  compressorSettings,
  currentCompressionResult,
  cropRect,
  rotationAngle,
  fineRotationAngle,
  flipH,
  flipV,
  watermarkMode,
  watermarkText,
  watermarkLogo,
  watermarkLayout,
  isProcessingCrop,
} from "../lib/stores/index";
import { uploadedImages } from "../lib/stores/uploadedImagesStore";
import { toast } from "../lib/toastStore";
import { generateBatchFilename } from "./naming";
import { cropWatermarkEngine } from "../services/cropWatermarkEngine";

/**
 * Triggers an immediate browser download for a Blob or Object URL.
 */
export function triggerFileDownload(url: string, filename: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Downloads the currently active/selected image in the Studio Compressor.
 */
export function downloadCurrentImage(): boolean {
  const activeId = selectedImageId.value;
  const images = uploadedImages.value;
  const selectedImage = images.find((img) => img.id === activeId) || images[0] || null;

  if (!selectedImage) {
    toast.error("No hay ninguna imagen seleccionada");
    return false;
  }

  const settings = compressorSettings.value;

  // Case 1: Download source image
  if (settings.format === "original") {
    triggerFileDownload(selectedImage.previewUrl, selectedImage.name);
    toast.success("Descargando imagen original", 2000);
    return true;
  }

  // Case 2: Optimized image ready
  const res = currentCompressionResult.value;
  if (!res || !res.blobUrl) {
    toast.error("No hay resultado de compresión listo");
    return false;
  }

  const filename = generateBatchFilename(selectedImage.name, res.format);
  triggerFileDownload(res.blobUrl, filename);
  toast.success("Descarga iniciada", 2000);
  return true;
}

/**
 * Resolves the appropriate export MIME format and filename with _crop suffix matching the original image.
 */
export function resolveCropExportMeta(type: string, name: string): {
  format: "image/png" | "image/jpeg" | "image/webp";
  filename: string;
} {
  const mime = (type || "").toLowerCase();
  let format: "image/png" | "image/jpeg" | "image/webp" = "image/png";
  let ext = "png";

  if (mime.includes("jpeg") || mime.includes("jpg")) {
    format = "image/jpeg";
    ext = "jpg";
  } else if (mime.includes("webp")) {
    format = "image/webp";
    ext = "webp";
  } else {
    format = "image/png";
    ext = "png";
  }

  const baseName = name.replace(/\.[^/.]+$/, "") || "imagen";
  return { format, filename: `${baseName}_crop.${ext}` };
}

/**
 * Downloads the currently active image with Crop and Watermark applied.
 */
export async function downloadCurrentCropWatermark(): Promise<boolean> {
  const activeId = selectedImageId.value;
  const images = uploadedImages.value;
  const selected = images.find((img) => img.id === activeId) || images[0] || null;

  if (!selected?.previewUrl) {
    toast.error("No hay ninguna imagen seleccionada");
    return false;
  }

  const { format, filename } = resolveCropExportMeta(selected.type, selected.name);

  try {
    isProcessingCrop.value = true;
    const blob = await cropWatermarkEngine.exportBlob(
      selected.previewUrl,
      {
        rect: cropRect.value,
        rotation: rotationAngle.value,
        fineRotation: fineRotationAngle.value,
        flipH: flipH.value,
        flipV: flipV.value,
        watermarkMode: watermarkMode.value,
        watermarkText: watermarkText.value,
        watermarkLogo: watermarkLogo.value,
        watermarkLayout: watermarkLayout.value,
      },
      format
    );

    const url = URL.createObjectURL(blob);
    triggerFileDownload(url, filename);
    URL.revokeObjectURL(url);
    toast.success("Imagen descargada con éxito.");
    return true;
  } catch (err) {
    console.error(err);
    toast.error("Error al exportar la imagen");
    return false;
  } finally {
    isProcessingCrop.value = false;
  }
}
