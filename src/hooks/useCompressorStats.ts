import { useMemo } from "preact/hooks";
import {
  calculatePercentChange,
  formatBytes,
  formatPercent,
} from "../utils/format";
import type { UploadedImage } from "../lib/stores/uploadedImagesStore";
import type { CompressionResultState, CompressorSettings } from "../types";

interface UseCompressorStatsParams {
  selectedImage: UploadedImage | null;
  compressionResult: CompressionResultState | null;
  settings: CompressorSettings;
  isCompressing: boolean;
}

export interface CompressorStatsResult {
  isOriginalMode: boolean;
  isIncreased: boolean;
  isDecreased: boolean;
  savedPercent: number;
  originalSizeText: string;
  compressedSizeText: string;
  savedPercentText: string;
  resultLabelText: string;
  /** Compact label for small screens: just the target format. */
  resultFormatText: string;
}

/**
 * Encapsulates the metric calculations and formatting for the compressor workspace.
 */
export function useCompressorStats({
  selectedImage,
  compressionResult,
  settings,
  isCompressing,
}: UseCompressorStatsParams): CompressorStatsResult {
  return useMemo(() => {
    const isOriginalMode = settings.format === "original";
    const originalSizeText = selectedImage ? formatBytes(selectedImage.size) : "-- MB";

    const compressedSizeText = isOriginalMode
      ? originalSizeText
      : compressionResult
        ? formatBytes(compressionResult.compressedSize)
        : isCompressing
          ? "..."
          : "-- KB";

    const savedPercent =
      isOriginalMode || !compressionResult
        ? 0
        : (calculatePercentChange(
            selectedImage?.size,
            compressionResult.compressedSize
          ) ?? compressionResult.savedPercent);
    const isIncreased = savedPercent > 0;
    const isDecreased = savedPercent < 0;

    const savedPercentText = isOriginalMode
      ? "0%"
      : compressionResult
        ? formatPercent(compressionResult.savedPercent)
        : isCompressing
          ? "..."
          : "--%";

    const resultLabelText = isCompressing
      ? "Optimizando..."
      : compressionResult
        ? `Resultado ${compressionResult.format.toUpperCase()} (Q:${compressionResult.quality})`
        : "Original";

    const resultFormatText = isCompressing
      ? "Optimizando..."
      : compressionResult
        ? compressionResult.format.toUpperCase()
        : "Original";

    return {
      isOriginalMode,
      isIncreased,
      isDecreased,
      savedPercent,
      originalSizeText,
      compressedSizeText,
      savedPercentText,
      resultLabelText,
      resultFormatText,
    };
  }, [selectedImage, compressionResult, settings.format, isCompressing]);
}
