/**
 * Generates a lightweight 150px max WebP thumbnail using off-thread
 * `createImageBitmap` + `OffscreenCanvas` (with HTML5 Canvas fallback)
 * and extracts natural dimensions of the source image.
 */

export interface ThumbnailResult {
  thumbnailUrl: string;
  naturalWidth: number;
  naturalHeight: number;
}

function fitDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxSize: number
): { width: number; height: number } {
  let width = naturalWidth;
  let height = naturalHeight;

  if (width > height) {
    if (width > maxSize) {
      height = Math.max(1, Math.round((height * maxSize) / width));
      width = maxSize;
    }
  } else if (height > maxSize) {
    width = Math.max(1, Math.round((width * maxSize) / height));
    height = maxSize;
  }

  return { width, height };
}

async function renderSourceToBlob(
  source: CanvasImageSource,
  width: number,
  height: number,
  onAfterDraw?: () => void
): Promise<Blob | null> {
  if (typeof OffscreenCanvas !== "undefined") {
    const offscreen = new OffscreenCanvas(width, height);
    const ctx = offscreen.getContext("2d");
    if (ctx && typeof offscreen.convertToBlob === "function") {
      ctx.drawImage(source, 0, 0, width, height);
      onAfterDraw?.();
      try {
        return await offscreen.convertToBlob({ type: "image/webp", quality: 0.6 });
      } catch {
        try {
          return await offscreen.convertToBlob({ type: "image/jpeg", quality: 0.7 });
        } catch {
          return null;
        }
      } finally {
        offscreen.width = 0;
        offscreen.height = 0;
      }
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx?.drawImage(source, 0, 0, width, height);
  onAfterDraw?.();

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        canvas.width = 0;
        canvas.height = 0;
        resolve(blob);
      },
      "image/webp",
      0.6
    );
  });
}

function createThumbnailViaImageElement(
  file: File,
  maxSize: number,
  existingPreviewUrl?: string
): Promise<ThumbnailResult> {
  return new Promise((resolve) => {
    const img = new Image();
    const ownsUrl = !existingPreviewUrl;
    const srcUrl = existingPreviewUrl || URL.createObjectURL(file);

    const cleanupOwnedUrl = () => {
      if (ownsUrl) URL.revokeObjectURL(srcUrl);
    };

    img.onload = async () => {
      const naturalWidth = img.naturalWidth || img.width || 800;
      const naturalHeight = img.naturalHeight || img.height || 600;
      const { width, height } = fitDimensions(naturalWidth, naturalHeight, maxSize);

      const blob = await renderSourceToBlob(img, width, height);
      cleanupOwnedUrl();

      resolve({
        thumbnailUrl: blob
          ? URL.createObjectURL(blob)
          : existingPreviewUrl || URL.createObjectURL(file),
        naturalWidth,
        naturalHeight,
      });
    };

    img.onerror = () => {
      cleanupOwnedUrl();
      resolve({
        thumbnailUrl: existingPreviewUrl || URL.createObjectURL(file),
        naturalWidth: 800,
        naturalHeight: 600,
      });
    };

    img.src = srcUrl;
  });
}

export async function createThumbnail(
  file: File,
  maxSize = 150,
  existingPreviewUrl?: string
): Promise<ThumbnailResult> {
  if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
    return {
      thumbnailUrl: existingPreviewUrl || URL.createObjectURL(file),
      naturalWidth: 800,
      naturalHeight: 800,
    };
  }

  // Fast path: off-main-thread decode + immediate GPU/RAM release via bitmap.close()
  if (typeof createImageBitmap === "function") {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      const naturalWidth = bitmap.width || 800;
      const naturalHeight = bitmap.height || 600;
      const { width, height } = fitDimensions(naturalWidth, naturalHeight, maxSize);

      const currentBitmap = bitmap;
      const blob = await renderSourceToBlob(currentBitmap, width, height, () => {
        currentBitmap.close();
        bitmap = null;
      });

      if (blob) {
        return {
          thumbnailUrl: URL.createObjectURL(blob),
          naturalWidth,
          naturalHeight,
        };
      }
      return {
        thumbnailUrl: existingPreviewUrl || URL.createObjectURL(file),
        naturalWidth,
        naturalHeight,
      };
    } catch {
      bitmap?.close();
      // Fall back to HTMLImageElement for formats where createImageBitmap fails
    }
  }

  return createThumbnailViaImageElement(file, maxSize, existingPreviewUrl);
}
