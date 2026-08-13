/**
 * Generates a lightweight 150px max WebP thumbnail using HTML5 Canvas
 */

export async function createThumbnail(
  file: File,
  maxSize = 150
): Promise<string> {
  return new Promise((resolve) => {
    if (file.type === "image/svg+xml") {
      resolve(URL.createObjectURL(file));
      return;
    }

    const img = new Image();
    const tempUrl = URL.createObjectURL(file);

    img.onload = () => {
      const canvas = document.createElement("canvas");
      let width = img.width;
      let height = img.height;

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
            resolve(URL.createObjectURL(blob));
          } else {
            resolve(URL.createObjectURL(file));
          }
        },
        "image/webp",
        0.6
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      resolve(URL.createObjectURL(file));
    };

    img.src = tempUrl;
  });
}
