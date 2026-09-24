import {
  selectedImageId,
  compressorSettings,
  currentCompressionResult,
} from "../lib/stores/index";
import { uploadedImages } from "../lib/stores/uploadedImagesStore";
import { toast } from "../lib/toastStore";
import { generateBatchFilename } from "./naming";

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
