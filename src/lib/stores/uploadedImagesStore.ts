import { signal, computed } from "@preact/signals";
import { createThumbnail } from "../createThumbnail";
import { toast } from "../toastStore";
import type { UploadedImage } from "../../types";

export type { UploadedImage };

/** The central store of uploaded images */
export const uploadedImages = signal<UploadedImage[]>([]);

/** Total count of loaded images */
export const imageCount = computed(() => uploadedImages.value.length);

/** True if at least one image is loaded */
export const hasImages = computed(() => uploadedImages.value.length > 0);

/** Total combined byte size of all images */
export const totalSize = computed(() =>
  uploadedImages.value.reduce((acc, img) => acc + img.size, 0)
);

/** Reactive progress signal for batch uploads */
export const uploadProgress = signal<{
  inProgress: boolean;
  loaded: number;
  total: number;
}>({ inProgress: false, loaded: 0, total: 0 });

/**
 * Yields the main execution thread to allow the browser to paint at 60 FPS,
 * handle touch events, and prevent UI freezing during large batch imports.
 */
const yieldToMain = (): Promise<void> => {
  if (
    typeof window !== "undefined" &&
    "scheduler" in window &&
    typeof (window as any).scheduler?.yield === "function"
  ) {
    return (window as any).scheduler.yield();
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
};

/**
 * Add one or more Files to the store in progressive chunks with real-time Toast feedback.
 * Prevents main thread starvation and avoids memory spikes (OOM) on mobile.
 */
export async function addImages(files: FileList | File[]): Promise<void> {
  const fileArray = Array.from(files);
  const current = uploadedImages.value;
  const existingKeys = new Set(current.map((img) => `${img.name}:${img.size}`));

  // 1. Fast preliminary dedup and MIME filtering
  const candidateFiles: File[] = [];
  for (const file of fileArray) {
    if (!file.type.startsWith("image/")) continue;
    const key = `${file.name}:${file.size}`;
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);
    candidateFiles.push(file);
  }

  if (candidateFiles.length === 0) {
    if (fileArray.length > 0) {
      toast.info("Las imágenes seleccionadas ya están en la lista.");
    }
    return;
  }

  // 2. Adaptive chunk sizing: 3 on mobile (conserve RAM/VRAM), 6 on desktop
  const isMobile =
    typeof navigator !== "undefined" &&
    (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 0 && typeof window !== "undefined" && window.innerWidth < 768));

  const BATCH_SIZE = isMobile ? 3 : 6;
  const totalCount = candidateFiles.length;
  const isMultiple = totalCount > 1;

  // 3. Show real-time loading Toast
  const initialTitle = isMultiple
    ? `Cargando ${totalCount} imágenes...`
    : `Cargando ${candidateFiles[0].name}...`;
  const toastId = toast.loading(initialTitle, 0);

  uploadProgress.value = {
    inProgress: true,
    loaded: 0,
    total: totalCount,
  };

  try {
    // 4. Process small batches consecutively
    for (let i = 0; i < totalCount; i += BATCH_SIZE) {
      const batch = candidateFiles.slice(i, i + BATCH_SIZE);

      // Process only this small chunk in parallel
      const batchEntries: UploadedImage[] = await Promise.all(
        batch.map(async (file) => {
          const previewUrl = URL.createObjectURL(file);
          const { thumbnailUrl, naturalWidth, naturalHeight } = await createThumbnail(file, 150);

          return {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            file,
            previewUrl,
            thumbnailUrl,
            name: file.name,
            size: file.size,
            type: file.type,
            naturalWidth,
            naturalHeight,
          };
        })
      );

      // Progressively append to the store so the user sees results immediately
      uploadedImages.value = [...uploadedImages.value, ...batchEntries];

      const loadedCount = Math.min(i + batch.length, totalCount);

      // Update reactive progress counter
      uploadProgress.value = {
        inProgress: true,
        loaded: loadedCount,
        total: totalCount,
      };

      // Dynamically update Toast title for multi-batch uploads
      if (isMultiple && totalCount > BATCH_SIZE) {
        toast.update(toastId, {
          title: `Cargando imágenes (${loadedCount} de ${totalCount})...`,
        });
      }

      // Yield main thread so the browser can composite the frame smoothly
      await yieldToMain();
    }

    // Success notification
    if (isMultiple) {
      toast.success(`${totalCount} imágenes agregadas con éxito`, 2500);
    } else {
      toast.success("Imagen lista para optimizar", 2000);
    }
  } catch (err: any) {
    console.error("[addImages] Error cargando imágenes:", err);
    toast.error("Error al procesar las imágenes", 3000);
  } finally {
    toast.dismiss(toastId);
    uploadProgress.value = { inProgress: false, loaded: 0, total: 0 };
  }
}


/**
 * Remove a single image by ID and revoke its Blob URLs.
 */
export function removeImage(id: string): void {
  const current = uploadedImages.value;
  const target = current.find((img) => img.id === id);

  if (target) {
    if (target.previewUrl) URL.revokeObjectURL(target.previewUrl);
    if (target.thumbnailUrl && target.thumbnailUrl !== target.previewUrl) {
      URL.revokeObjectURL(target.thumbnailUrl);
    }
    uploadedImages.value = current.filter((img) => img.id !== id);
  }
}

/**
 * Clear all images from the store and revoke ALL ObjectURLs. 
 */
export function clearAllImages(): void {
  uploadedImages.value.forEach((img) => {
    if (img.previewUrl) URL.revokeObjectURL(img.previewUrl);
    if (img.thumbnailUrl && img.thumbnailUrl !== img.previewUrl) {
      URL.revokeObjectURL(img.thumbnailUrl);
    }
  });
  uploadedImages.value = [];
}
