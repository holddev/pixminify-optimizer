import { signal, computed } from "@preact/signals";
import { createThumbnail } from "./createThumbnail";

export interface UploadedImage {
  id: string;
  file: File;
  previewUrl: string;
  thumbnailUrl: string;
  name: string;
  size: number;
  type: string;
}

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


/**
 * Add one or more Files to the store asynchronously with previewUrl and thumbnailUrl. 
 */
export async function addImages(files: File[]): Promise<void> {
  const current = uploadedImages.value;
  const existingKeys = new Set(current.map((img) => `${img.name}:${img.size}`));

  const candidateFiles: File[] = [];

  for (const file of files) {
    if (!file.type.startsWith("image/")) continue;
    const key = `${file.name}:${file.size}`;
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);
    candidateFiles.push(file);
  }

  if (candidateFiles.length === 0) return;

  const newEntries: UploadedImage[] = await Promise.all(
    candidateFiles.map(async (file) => {
      const previewUrl = URL.createObjectURL(file);
      const thumbnailUrl = await createThumbnail(file, 150);

      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl,
        thumbnailUrl,
        name: file.name,
        size: file.size,
        type: file.type,
      };
    })
  );

  uploadedImages.value = [...current, ...newEntries];
}

/**
 * Remove a single image by ID.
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
 * Clear all images from the store and revoker ALL ObjectURLs. 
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
