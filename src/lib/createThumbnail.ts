/**
 * Generates a lightweight 150px max WebP thumbnail using HTML5 Canvas
 * and extracts natural dimensions of the source image.
 */

export interface ThumbnailResult {
  thumbnailUrl: string;
  naturalWidth: number;
  naturalHeight: number;
}

export async function createThumbnail(
  file: File,
  maxSize = 150
): Promise<ThumbnailResult> {
  return new Promise((resolve) => {
    if (file.type === "image/svg+xml") {
      const url = URL.createObjectURL(file);
      resolve({
        thumbnailUrl: url,
        naturalWidth: 800,
        naturalHeight: 800,
      });
      return;
    }

    const img = new Image();
    const tempUrl = URL.createObjectURL(file);

    img.onload = () => {
      const naturalWidth = img.naturalWidth || img.width || 800;
      const naturalHeight = img.naturalHeight || img.height || 600;

      const canvas = document.createElement("canvas");
      let width = naturalWidth;
      let height = naturalHeight;

      if (width > height) {
        if (width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        }
      } else {
        if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, width, height);

      URL.revokeObjectURL(tempUrl);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve({
              thumbnailUrl: URL.createObjectURL(blob),
              naturalWidth,
              naturalHeight,
            });
          } else {
            resolve({
              thumbnailUrl: URL.createObjectURL(file),
              naturalWidth,
              naturalHeight,
            });
          }
        },
        "image/webp",
        0.6
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      resolve({
        thumbnailUrl: URL.createObjectURL(file),
        naturalWidth: 800,
        naturalHeight: 600,
      });
    };

    img.src = tempUrl;
  });
}
