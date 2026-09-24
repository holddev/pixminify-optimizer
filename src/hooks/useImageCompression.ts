import { useRef, useEffect } from "preact/hooks";
import {
  compressorSettings,
  currentCompressionResult,
  isCompressing,
} from "../lib/stores/index";
import type { UploadedImage, CompressorSettings, CompressionResultState } from "../types";
import {
  compressSingleImage,
  extractCompressorOptions,
  extractCompressorQuality,
} from "../services/imageCompressor";
import { toast } from "../lib/toastStore";
import { downloadCurrentImage } from "../utils/download";


export interface UseImageCompressionProps {
  selectedImage: UploadedImage | null;
  settings: CompressorSettings;
}

export interface UseImageCompressionResult {
  compressionResult: CompressionResultState | null;
  isCompressing: boolean;
  downloadCurrentImage: () => boolean;
}

export function useImageCompression({
  selectedImage,
  settings,
}: UseImageCompressionProps): UseImageCompressionResult {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef(0); // incremented on each new task to discard stale results
  const prevImageIdRef = useRef<string | null>(null);
  const lastBlobUrlRef = useRef<string | null>(null);

  const cleanupLastBlobUrl = () => {
    if (lastBlobUrlRef.current) {
      URL.revokeObjectURL(lastBlobUrlRef.current);
      lastBlobUrlRef.current = null;
    }
  };

  // Revoke blob URL on component unmount
  useEffect(() => {
    return () => {
      cleanupLastBlobUrl();
    };
  }, []);

  // ── Debounced Compression ────────
  const settingsKey = JSON.stringify(settings);

  useEffect(() => {
    if (!selectedImage) {
      cleanupLastBlobUrl();
      currentCompressionResult.value = null;
      isCompressing.value = false;
      return;
    }

    // Immediately reset and revoke result when switching to a different image
    if (prevImageIdRef.current !== selectedImage.id) {
      prevImageIdRef.current = selectedImage.id;
      cleanupLastBlobUrl();
      currentCompressionResult.value = null;
    }

    if (settings.format === "original") {
      cleanupLastBlobUrl();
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
          cleanupLastBlobUrl();
          lastBlobUrlRef.current = res.blobUrl;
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
    }, 180);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [selectedImage?.id, settingsKey]);

  return {
    compressionResult: currentCompressionResult.value,
    isCompressing: isCompressing.value,
    downloadCurrentImage,
  };
}

export default useImageCompression;
