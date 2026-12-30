import {
  selectedImageId,
  compressorSettings,
  currentCompressionResult,
  results as bgResults,
  engineImageId,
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
  isGeneratingFavicons,
  faviconAppearance,
  faviconManifest,
  faviconPackageOptions,
} from "../lib/stores/index";
import { uploadedImages } from "../lib/stores/uploadedImagesStore";
import { toast } from "../lib/toastStore";
import { generateBatchFilename } from "./naming";
import { bgRemovalEngine } from "../services/bgRemovalEngine";
import { cropWatermarkEngine } from "../services/cropWatermarkEngine";
import { faviconEngine } from "../services/faviconEngine";

function getSelectedUploadedImage() {
  const activeId = selectedImageId.value;
  const images = uploadedImages.value;
  return images.find((img) => img.id === activeId) || images[0] || null;
}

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
  const selectedImage = getSelectedUploadedImage();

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
 * Downloads the currently active cutout produced by Background Removal.
 */
export async function downloadCurrentCutout(): Promise<boolean> {
  const selected = getSelectedUploadedImage();
  if (!selected) return false;

  // The engine is the single source of truth: export the current shared
  // mask (AI base + wand + SAM + brush). The cached blob is only a fallback
  // for images the engine has not loaded.
  let blob: Blob | null = null;
  if (
    bgRemovalEngine.isReady &&
    bgRemovalEngine.hasEdits &&
    engineImageId.value === selected.id
  ) {
    blob = await bgRemovalEngine.exportBlob();
  }
  if (!blob) {
    blob = bgResults.value[selected.id]?.blob ?? null;
  }
  if (!blob) {
    toast.error("No hay recorte para descargar");
    return false;
  }

  const url = URL.createObjectURL(blob);
  const baseName = selected.name.replace(/\.[^/.]+$/, "") || "cutout";
  triggerFileDownload(url, `${baseName}_sin_fondo.png`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast.success("Imagen sin fondo descargada.");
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
  const selected = getSelectedUploadedImage();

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
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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

/**
 * Downloads the complete favicons & PWA package ZIP for the active image.
 */
export async function downloadCurrentFaviconsZip(): Promise<boolean> {
  const selected = getSelectedUploadedImage();
  if (!selected?.previewUrl) return false;

  try {
    isGeneratingFavicons.value = true;
    const img = await faviconEngine.loadImage(selected.previewUrl);
    const baseName = selected.name.replace(/\.[^/.]+$/, "") || "favicons";

    await faviconEngine.downloadPackageZip(
      img,
      faviconAppearance.value,
      faviconManifest.value,
      faviconPackageOptions.value,
      baseName
    );

    toast.success("Paquete de favicons descargado con éxito.");
    return true;
  } catch (err) {
    console.error(err);
    toast.error("Error al generar el archivo ZIP de favicons");
    return false;
  } finally {
    isGeneratingFavicons.value = false;
  }
}
