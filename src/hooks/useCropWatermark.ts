import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { UploadedImage } from "../lib/stores/uploadedImagesStore";
import {
  cropCamera,
  cropRect,
  resetCropCamera,
  rotationAngle,
  selectedAspectRatio,
  setCropCamera,
  setCropRect,
  type NormalizedRect,
} from "../lib/stores/cropWatermarkStore";
import {
  computeAutoZoomCamera,
  computeFittedStageSize,
  computeInitialCropBox,
} from "../utils/cropGeometry";
import { useElementSize } from "./useElementSize";

interface UseCropWatermarkOptions {
  selectedImage: UploadedImage | null;
}

export function useCropWatermark({ selectedImage }: UseCropWatermarkOptions) {
  const [naturalDimensions, setNaturalDimensions] = useState<{
    width: number;
    height: number;
  }>(() => ({
    width: selectedImage?.naturalWidth || 0,
    height: selectedImage?.naturalHeight || 0,
  }));

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewportSize = useElementSize(
    viewportRef,
    { width: 0, height: 0 },
    Boolean(selectedImage)
  );

  const currentPreset = selectedAspectRatio.value;
  const isRotated90 = Math.abs(rotationAngle.value % 180) === 90;

  const effectiveWidth = isRotated90
    ? naturalDimensions.height
    : naturalDimensions.width;
  const effectiveHeight = isRotated90
    ? naturalDimensions.width
    : naturalDimensions.height;

  // Synchronize natural dimensions from selectedImage (with Image fallback if 0)
  useEffect(() => {
    if (!selectedImage) return;

    if (selectedImage.naturalWidth > 0 && selectedImage.naturalHeight > 0) {
      setNaturalDimensions({
        width: selectedImage.naturalWidth,
        height: selectedImage.naturalHeight,
      });
      return;
    }

    if (!selectedImage.previewUrl) return;
    let active = true;
    const img = new Image();
    img.src = selectedImage.previewUrl;
    img.onload = () => {
      if (!active || !img.naturalWidth || !img.naturalHeight) return;
      setNaturalDimensions({
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    };
    return () => {
      active = false;
    };
  }, [
    selectedImage?.id,
    selectedImage?.previewUrl,
    selectedImage?.naturalWidth,
    selectedImage?.naturalHeight,
  ]);

  // Recompute crop box & reset auto-zoom when image, orientation (90°), or aspect preset changes
  useEffect(() => {
    if (!selectedImage || effectiveWidth <= 0 || effectiveHeight <= 0) return;
    const nextBox = computeInitialCropBox(
      effectiveWidth,
      effectiveHeight,
      currentPreset
    );
    setCropRect(nextBox);
    resetCropCamera();
  }, [
    selectedImage?.id,
    effectiveWidth,
    effectiveHeight,
    currentPreset,
  ]);

  const stageSize = useMemo(
    () =>
      computeFittedStageSize(
        viewportSize.width,
        viewportSize.height,
        effectiveWidth,
        effectiveHeight,
        14
      ),
    [viewportSize.width, viewportSize.height, effectiveWidth, effectiveHeight]
  );

  // Re-center auto-zoom cleanly if viewport resizes (e.g. toggling inspector) while zoomed in
  useEffect(() => {
    if (cropCamera.peek().zoom <= 1.01) return;
    if (stageSize.width <= 0 || stageSize.height <= 0) return;

    const nextCam = computeAutoZoomCamera(
      cropRect.peek(),
      stageSize.width,
      stageSize.height,
      viewportSize.width,
      viewportSize.height
    );
    setCropCamera(nextCam);
  }, [
    stageSize.width,
    stageSize.height,
    viewportSize.width,
    viewportSize.height,
  ]);

  const handleCropDragEnd = useCallback(
    (finalRect: NormalizedRect) => {
      const nextCam = computeAutoZoomCamera(
        finalRect,
        stageSize.width,
        stageSize.height,
        viewportSize.width,
        viewportSize.height
      );
      setCropCamera(nextCam);
    },
    [stageSize.width, stageSize.height, viewportSize.width, viewportSize.height]
  );

  return {
    viewportRef,
    containerRef,
    naturalDimensions,
    effectiveWidth,
    effectiveHeight,
    isRotated90,
    stageSize,
    handleCropDragEnd,
  };
}
