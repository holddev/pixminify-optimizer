import { useRef, useEffect } from "preact/hooks";
import {
  compressorSettings,
  currentCompressionResult,
  isCompressing,
} from "../lib/stores/index";
import type { UploadedImage, CompressorSettings } from "../types";
import {
  compressSingleImage,
  extractCompressorOptions,
  extractCompressorQuality,
} from "../services/imageCompressor";
import { toast } from "../lib/toastStore";

interface UseImageCompressionProps {
  selectedImage: UploadedImage | null;
  settings: CompressorSettings;
}

export function useImageCompression({
  selectedImage,
  settings,
}: UseImageCompressionProps) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef(0); // incremented on each new task to discard stale results
  const prevImageIdRef = useRef<string | null>(null);

  // ── Debounced Compression (300ms) ──────────────────────────────────
  const settingsKey = JSON.stringify(settings);

  useEffect(() => {
    if (!selectedImage) {
      currentCompressionResult.value = null;
      isCompressing.value = false;
      return;
    }

    // Immediately reset result when switching to a different image
    if (prevImageIdRef.current !== selectedImage.id) {
      prevImageIdRef.current = selectedImage.id;
      currentCompressionResult.value = null;
    }

    if (settings.format === "original") {
      currentCompressionResult.value = null;
      isCompressing.value = false;
      return;
    }

    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    const taskVersion = ++abortRef.current;

    timeoutRef.current = setTimeout(async () => {
      isCompressing.value = true;
      try {
        const opts = extractCompressorOptions(compressorSettings.value);
        const q = extractCompressorQuality(compressorSettings.value);
        const fmt = compressorSettings.value.format;

        const res = await compressSingleImage(selectedImage.file, fmt, q, opts);

        // Only apply if this is still the latest task
        if (abortRef.current === taskVersion) {
          currentCompressionResult.value = res;
        } else {
          URL.revokeObjectURL(res.blobUrl);
        }
      } catch (err: any) {
        if (abortRef.current === taskVersion) {
          console.error("[Compressor] Compression error:", err);
          toast.error("Error al optimizar imagen: " + (err?.message || "desconocido"));
        }
      } finally {
        if (abortRef.current === taskVersion) {
          isCompressing.value = false;
        }
      }
    }, 300);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [selectedImage?.id, settingsKey]);

  // ── Download Handler ───────────────────────────────────────────────
  const handleDownload = () => {
    if (!selectedImage) {
      toast.error("No hay ninguna imagen seleccionada");
      return;
    }

    if (settings.format === "original") {
      const link = document.createElement("a");
      link.href = selectedImage.previewUrl;
      link.download = selectedImage.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Descargando imagen original", 2000);
      return;
    }

    const res = currentCompressionResult.value;
    if (!res || !res.blobUrl) {
      toast.error("No hay resultado de compresión listo");
      return;
    }
    const link = document.createElement("a");
    link.href = res.blobUrl;
    const ext =
      res.format === "jpg" ? "jpg" : res.format === "oxipng" ? "png" : res.format;
    const originalName = selectedImage?.name || "imagen";
    link.download = originalName.replace(/\.[^.]+$/, `.${ext}`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Descarga iniciada", 2000);
  };

  return {
    handleDownload,
  };
}
