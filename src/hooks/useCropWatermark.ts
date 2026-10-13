import { useEffect, useRef, useState } from "preact/hooks";
import type { UploadedImage } from "../lib/stores/uploadedImagesStore";
import {
  selectedAspectRatio,
  setCropRect,
} from "../lib/stores/cropWatermarkStore";
import { computeInitialCropBox } from "../utils/cropGeometry";

interface UseCropWatermarkOptions {
  selectedImage: UploadedImage | null;
}

export function useCropWatermark({ selectedImage }: UseCropWatermarkOptions) {
  const [naturalDimensions, setNaturalDimensions] = useState<{
    width: number;
    height: number;
  }>({
    width: selectedImage?.naturalWidth || 0,
    height: selectedImage?.naturalHeight || 0,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastAspectRatioRef = useRef(selectedAspectRatio.value);

  // Synchronize natural dimensions directly from selectedImage
  useEffect(() => {
    if (!selectedImage) return;
    const w = selectedImage.naturalWidth || 800;
    const h = selectedImage.naturalHeight || 600;
    setNaturalDimensions({ width: w, height: h });

    // Initialize crop box to current aspect ratio
    const initialBox = computeInitialCropBox(w, h, selectedAspectRatio.value);
    setCropRect(initialBox);
  }, [selectedImage?.id, selectedImage?.naturalWidth, selectedImage?.naturalHeight]);

  // Adjust crop box when aspect ratio changes
  useEffect(() => {
    const currentPreset = selectedAspectRatio.value;
    if (lastAspectRatioRef.current !== currentPreset) {
      lastAspectRatioRef.current = currentPreset;
      if (naturalDimensions.width > 0 && naturalDimensions.height > 0) {
        const nextBox = computeInitialCropBox(
          naturalDimensions.width,
          naturalDimensions.height,
          currentPreset
        );
        setCropRect(nextBox);
      }
    }
  }, [selectedAspectRatio.value, naturalDimensions.width, naturalDimensions.height]);

  return {
    containerRef,
    naturalDimensions,
  };
}
