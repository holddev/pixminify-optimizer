import { useState, useEffect, useRef } from "preact/hooks";
import { updateResizeOption } from "../lib/stores/index";
import type { ResizeOptions } from "../types";
import { useDebounce } from "./useDebounce";

interface UseImageResizeProps {
  previewUrl?: string;
  imageId?: string;
  resizeSettings: ResizeOptions;
}

export function useImageResize({
  previewUrl,
  imageId,
  resizeSettings,
}: UseImageResizeProps) {
  const [originalDimensions, setOriginalDimensions] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });

  const [localWidth, setLocalWidth] = useState<number | string>("");
  const [localHeight, setLocalHeight] = useState<number | string>("");
  const lastEdited = useRef<"width" | "height" | null>(null);

  const debouncedWidth = useDebounce(localWidth, 400);
  const debouncedHeight = useDebounce(localHeight, 400);

  // Load natural dimensions of current image
  useEffect(() => {
    if (!previewUrl) return;
    let active = true;
    const img = new Image();
    img.src = previewUrl;
    img.onload = () => {
      if (!active) return;
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      setOriginalDimensions({ width: w, height: h });
      setLocalWidth(w);
      setLocalHeight(h);
      updateResizeOption("width", w);
      updateResizeOption("height", h);
    };
    return () => {
      active = false;
    };
  }, [imageId, previewUrl]);

  // Sync debounced dimensions to studioStore maintaining aspect ratio
  useEffect(() => {
    if (!debouncedWidth || !debouncedHeight) return;
    const w = Number(debouncedWidth);
    const h = Number(debouncedHeight);
    if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) return;

    if (
      resizeSettings.maintainAspectRatio &&
      originalDimensions.width > 0 &&
      originalDimensions.height > 0
    ) {
      if (lastEdited.current === "width") {
        lastEdited.current = null;
        const ratio = originalDimensions.height / originalDimensions.width;
        const computedHeight = Math.max(1, Math.round(w * ratio));
        setLocalHeight(computedHeight);
        updateResizeOption("width", w);
        updateResizeOption("height", computedHeight);
      } else if (lastEdited.current === "height") {
        lastEdited.current = null;
        const ratio = originalDimensions.width / originalDimensions.height;
        const computedWidth = Math.max(1, Math.round(h * ratio));
        setLocalWidth(computedWidth);
        updateResizeOption("width", computedWidth);
        updateResizeOption("height", h);
      } else {
        updateResizeOption("width", w);
        updateResizeOption("height", h);
      }
    } else {
      updateResizeOption("width", w);
      updateResizeOption("height", h);
    }
  }, [
    debouncedWidth,
    debouncedHeight,
    resizeSettings.maintainAspectRatio,
    originalDimensions.width,
    originalDimensions.height,
  ]);

  const handleWidthChange = (val: string) => {
    lastEdited.current = "width";
    setLocalWidth(val);
  };

  const handleHeightChange = (val: string) => {
    lastEdited.current = "height";
    setLocalHeight(val);
  };

  const handlePresetScale = (fraction: number) => {
    if (originalDimensions.width > 0 && originalDimensions.height > 0) {
      const w = Math.max(1, Math.round(originalDimensions.width * fraction));
      const h = Math.max(1, Math.round(originalDimensions.height * fraction));
      lastEdited.current = null;
      setLocalWidth(w);
      setLocalHeight(h);
      updateResizeOption("width", w);
      updateResizeOption("height", h);
    }
  };

  return {
    originalDimensions,
    localWidth,
    localHeight,
    handleWidthChange,
    handleHeightChange,
    handlePresetScale,
  };
}
