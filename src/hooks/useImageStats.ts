import { useMemo } from "preact/hooks";
import type { UploadedImage, ProcessedImageResult } from "../types";

export function useImageStats(
  images: UploadedImage[],
  processedFiles: ProcessedImageResult[]
) {
  // Total byte size of all raw uploaded images
  const allImagesOriginalSize = useMemo(() => {
    return images.reduce((acc, img) => acc + img.size, 0);
  }, [images]);

  // Aggregate size of processed original vs compressed
  const totalProcessedOriginalSize = useMemo(() => {
    return processedFiles.reduce((acc, cur) => acc + cur.originalSize, 0);
  }, [processedFiles]);

  const totalProcessedCompressedSize = useMemo(() => {
    return processedFiles.reduce((acc, cur) => acc + cur.compressedSize, 0);
  }, [processedFiles]);

  const sizeDifference = totalProcessedCompressedSize - totalProcessedOriginalSize;

  const totalPercentChange = useMemo(() => {
    if (totalProcessedOriginalSize <= 0) return 0;
    return Number(((sizeDifference / totalProcessedOriginalSize) * 100).toFixed(1));
  }, [sizeDifference, totalProcessedOriginalSize]);

  return {
    allImagesOriginalSize,
    totalProcessedOriginalSize,
    totalProcessedCompressedSize,
    sizeDifference,
    totalPercentChange,
  };
}
