
export interface ImagePixelCoords {
  imgX: number;
  imgY: number;
  radius: number;
}

/**
 * Calculates exact image-space coordinates from client viewport coordinates,
 * taking into account letterboxing/pillarboxing caused by `object-contain`.
 */
export function getLetterboxImageCoords(
  clientX: number,
  clientY: number,
  img: HTMLImageElement | null,
  brushRadius: number = 35
): ImagePixelCoords | null {
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;

  const rect = img.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;

  const naturalWidth = img.naturalWidth;
  const naturalHeight = img.naturalHeight;

  const containerAspect = rect.width / rect.height;
  const imgAspect = naturalWidth / naturalHeight;

  let actualWidth = rect.width;
  let actualHeight = rect.height;
  let actualLeft = rect.left;
  let actualTop = rect.top;

  if (imgAspect > containerAspect) {
    // Image is wider than container -> letterbox top & bottom
    actualHeight = rect.width / imgAspect;
    actualTop = rect.top + (rect.height - actualHeight) / 2;
  } else {
    // Image is taller/squarer than container -> letterbox left & right
    actualWidth = rect.height * imgAspect;
    actualLeft = rect.left + (rect.width - actualWidth) / 2;
  }

  const relX = clientX - actualLeft;
  const relY = clientY - actualTop;

  // Click outside visible image bounds
  if (relX < 0 || relX > actualWidth || relY < 0 || relY > actualHeight) {
    return null;
  }

  const normX = relX / actualWidth;
  const normY = relY / actualHeight;

  const imgX = Math.round(normX * naturalWidth);
  const imgY = Math.round(normY * naturalHeight);

  // Exact scale factor between screen pixels and natural image buffer pixels
  const scaleRatio = naturalWidth / actualWidth;
  const radius = Math.max(1, Math.round(brushRadius * scaleRatio));

  return { imgX, imgY, radius };
}
