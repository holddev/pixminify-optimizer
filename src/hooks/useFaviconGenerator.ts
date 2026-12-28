import { useEffect, useRef, useState, useCallback, useMemo } from "preact/hooks";
import type { UploadedImage } from "../lib/stores/uploadedImagesStore";
import {
  faviconAppearance,
  faviconManifest,
  faviconPackageOptions,
  generatedPreviews,
} from "../lib/stores/faviconStore";
import { faviconEngine } from "../services/faviconEngine";
import { triggerFileDownload } from "../utils/download";
import { toast } from "../lib/toastStore";

interface UseFaviconGeneratorProps {
  selectedImage: UploadedImage | null;
}

export interface GeneratedFaviconPreviews {
  p16: string;
  p32: string;
  p48: string;
  p180: string;
  p192: string;
  p512: string;
  pCustom: string;
}

const EMPTY_PREVIEWS: GeneratedFaviconPreviews = {
  p16: "",
  p32: "",
  p48: "",
  p180: "",
  p192: "",
  p512: "",
  pCustom: "",
};

export function useFaviconGenerator({ selectedImage }: UseFaviconGeneratorProps) {
  // Initialize with cached previews if already generated to prevent flashes
  const [previews, setPreviews] = useState<GeneratedFaviconPreviews>(() => {
    const cached = generatedPreviews.value as unknown as GeneratedFaviconPreviews;
    if (cached && cached.p16) {
      return cached;
    }
    return EMPTY_PREVIEWS;
  });

  const appearance = faviconAppearance.value;
  const manifest = faviconManifest.value;
  const pkgOptions = faviconPackageOptions.value;

  const isRenderingRef = useRef<boolean>(false);
  const needsFollowupRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<number | null>(null);
  const lastKeyRef = useRef<string>("");

  const currentGenKey = `${selectedImage?.previewUrl || ""}_${appearance.cornerRadius}_${appearance.hasBackground}_${appearance.backgroundColor}_${appearance.padding}_${pkgOptions.customSize}`;

  // High-performance real-time preview generation with granular dependency tracking
  useEffect(() => {
    if (!selectedImage?.previewUrl) {
      setPreviews(EMPTY_PREVIEWS);
      lastKeyRef.current = "";
      return;
    }

    // Skip redundant re-rendering if generated previews already match parameters
    if (lastKeyRef.current === currentGenKey && previews.p16) {
      return;
    }

    const runGeneration = async () => {
      if (isRenderingRef.current) {
        needsFollowupRef.current = true;
        return;
      }

      isRenderingRef.current = true;
      try {
        const img = await faviconEngine.loadImage(selectedImage.previewUrl);
        const currentAppearance = faviconAppearance.value;
        const currentPkg = faviconPackageOptions.value;

        // Render preview canvases
        // For screen display in 52px thumbnail boxes, 192px is ultra-crisp Retina and 16x faster than 512px
        const c16 = faviconEngine.renderFaviconCanvas(img, 16, currentAppearance);
        const c32 = faviconEngine.renderFaviconCanvas(img, 32, currentAppearance);
        const c48 = faviconEngine.renderFaviconCanvas(img, 48, currentAppearance);
        const c180 = faviconEngine.renderFaviconCanvas(img, 180, currentAppearance);
        const c192 = faviconEngine.renderFaviconCanvas(img, 192, currentAppearance);
        const p192Url = c192.toDataURL("image/png");

        const customSize = currentPkg.customSize > 0 ? Math.min(192, currentPkg.customSize) : 192;
        const pCustomUrl =
          customSize === 192
            ? p192Url
            : faviconEngine.renderFaviconCanvas(img, customSize, currentAppearance).toDataURL("image/png");

        const updatedPreviews: GeneratedFaviconPreviews = {
          p16: c16.toDataURL("image/png"),
          p32: c32.toDataURL("image/png"),
          p48: c48.toDataURL("image/png"),
          p180: c180.toDataURL("image/png"),
          p192: p192Url,
          p512: p192Url,
          pCustom: pCustomUrl,
        };

        setPreviews(updatedPreviews);
        generatedPreviews.value = updatedPreviews as unknown as Record<string, string>;
        lastKeyRef.current = currentGenKey;
      } catch (err) {
        console.warn("Favicon preview generation failed:", err);
      } finally {
        isRenderingRef.current = false;
        if (needsFollowupRef.current) {
          needsFollowupRef.current = false;
          // Schedule trailing frame for the latest slider values
          requestAnimationFrame(() => {
            runGeneration();
          });
        }
      }
    };

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      runGeneration();
    }, 25);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [
    selectedImage?.previewUrl,
    appearance.cornerRadius,
    appearance.hasBackground,
    appearance.backgroundColor,
    appearance.padding,
    pkgOptions.customSize,
    currentGenKey,
  ]);

  // Single file direct download
  const handleDownloadSingle = useCallback(
    async (size: number, filename: string) => {
      if (!selectedImage?.previewUrl) return;

      try {
        const img = await faviconEngine.loadImage(selectedImage.previewUrl);
        const canvas = faviconEngine.renderFaviconCanvas(
          img,
          size,
          faviconAppearance.value
        );
        const blob = await faviconEngine.canvasToBlob(canvas);
        const url = URL.createObjectURL(blob);

        triggerFileDownload(url, filename);
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        toast.success(`Descargado ${filename}`);
      } catch {
        toast.error(`Error al descargar ${filename}`);
      }
    },
    [selectedImage?.previewUrl]
  );

  // Download favicon.ico directly
  const handleDownloadIco = useCallback(async () => {
    if (!selectedImage?.previewUrl) return;

    try {
      const img = await faviconEngine.loadImage(selectedImage.previewUrl);
      const blob = await faviconEngine.generateIcoBlob(
        img,
        faviconAppearance.value
      );
      const url = URL.createObjectURL(blob);

      triggerFileDownload(url, "favicon.ico");
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      toast.success("favicon.ico multi-resolución descargado");
    } catch {
      toast.error("Error al generar favicon.ico");
    }
  }, [selectedImage?.previewUrl]);

  // Formatted manifest JSON preview string
  const manifestJson = useMemo(() => {
    return faviconEngine.generateManifestJson(manifest, pkgOptions);
  }, [manifest, pkgOptions]);

  return {
    previews,
    manifestJson,
    handleDownloadSingle,
    handleDownloadIco,
  };
}
