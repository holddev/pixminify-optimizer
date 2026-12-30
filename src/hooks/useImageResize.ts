import { useState, useEffect, useRef, useCallback } from "preact/hooks";
import { updateResizeOption, updateResizeOptions } from "../lib/stores/index";
import type { ResizeOptions } from "../types";

const MIN_DIMENSION = 1;
const MAX_DIMENSION = 10000;
const COMMIT_DELAY_MS = 180;

function clampDimension(value: number): number {
  return Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, Math.round(value)));
}

function computeLinkedPair(
  editedAxis: "width" | "height",
  rawValue: number,
  origWidth: number,
  origHeight: number
): { width: number; height: number } {
  if (editedAxis === "width") {
    const ratio = origHeight / origWidth;
    let width = clampDimension(rawValue);
    let height = Math.max(MIN_DIMENSION, Math.round(width * ratio));
    if (height > MAX_DIMENSION) {
      height = MAX_DIMENSION;
      width = clampDimension(height / ratio);
    }
    return { width, height };
  }

  const ratio = origWidth / origHeight;
  let height = clampDimension(rawValue);
  let width = Math.max(MIN_DIMENSION, Math.round(height * ratio));
  if (width > MAX_DIMENSION) {
    width = MAX_DIMENSION;
    height = clampDimension(width / ratio);
  }
  return { width, height };
}

interface UseImageResizeProps {
  previewUrl?: string;
  imageId?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  resizeSettings: ResizeOptions;
}

export function useImageResize({
  previewUrl,
  imageId,
  naturalWidth = 0,
  naturalHeight = 0,
  resizeSettings,
}: UseImageResizeProps) {
  const [originalDimensions, setOriginalDimensions] = useState<{
    width: number;
    height: number;
  }>(() => ({
    width: naturalWidth > 0 ? naturalWidth : 0,
    height: naturalHeight > 0 ? naturalHeight : 0,
  }));

  const [localWidth, setLocalWidth] = useState<string>(() => {
    if (resizeSettings.enabled && resizeSettings.width > 0) {
      return String(resizeSettings.width);
    }
    return naturalWidth > 0 ? String(naturalWidth) : "";
  });

  const [localHeight, setLocalHeight] = useState<string>(() => {
    if (resizeSettings.enabled && resizeSettings.height > 0) {
      return String(resizeSettings.height);
    }
    return naturalHeight > 0 ? String(naturalHeight) : "";
  });

  const lastEditedRef = useRef<"width" | "height">("width");
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingCommitRef = useRef<{ width: number; height: number } | null>(null);
  const resizeSettingsRef = useRef(resizeSettings);
  resizeSettingsRef.current = resizeSettings;

  const cancelPendingCommit = useCallback(() => {
    if (commitTimerRef.current) {
      clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    pendingCommitRef.current = null;
  }, []);

  const commitNow = useCallback(
    (width: number, height: number) => {
      cancelPendingCommit();
      updateResizeOptions({ width, height });
    },
    [cancelPendingCommit]
  );

  const scheduleCommit = useCallback(
    (width: number, height: number) => {
      cancelPendingCommit();
      pendingCommitRef.current = { width, height };
      commitTimerRef.current = setTimeout(() => {
        const pending = pendingCommitRef.current;
        commitTimerRef.current = null;
        pendingCommitRef.current = null;
        if (pending) {
          updateResizeOptions({ width: pending.width, height: pending.height });
        }
      }, COMMIT_DELAY_MS);
    },
    [cancelPendingCommit]
  );

  // Cleanup pending commit timer on unmount
  useEffect(() => {
    return () => {
      if (commitTimerRef.current) {
        clearTimeout(commitTimerRef.current);
      }
    };
  }, []);

  // Sync natural dimensions when selected image changes
  useEffect(() => {
    const applyNaturalDimensions = (w: number, h: number) => {
      setOriginalDimensions({ width: w, height: h });

      const currentResize = resizeSettingsRef.current;
      const shouldPreserveCustom =
        currentResize.enabled && currentResize.width > 0 && currentResize.height > 0;

      if (shouldPreserveCustom) {
        setLocalWidth(String(currentResize.width));
        setLocalHeight(String(currentResize.height));
        return;
      }

      cancelPendingCommit();
      setLocalWidth(String(w));
      setLocalHeight(String(h));
      updateResizeOptions({ width: w, height: h });
    };

    if (naturalWidth > 0 && naturalHeight > 0) {
      applyNaturalDimensions(naturalWidth, naturalHeight);
      return;
    }

    if (!previewUrl) return;
    let active = true;
    const img = new Image();
    img.src = previewUrl;
    img.onload = () => {
      if (!active || !img.naturalWidth || !img.naturalHeight) return;
      applyNaturalDimensions(img.naturalWidth, img.naturalHeight);
    };
    return () => {
      active = false;
    };
  }, [imageId, previewUrl, naturalWidth, naturalHeight, cancelPendingCommit]);

  const handleWidthChange = useCallback(
    (rawVal: string) => {
      lastEditedRef.current = "width";
      cancelPendingCommit();

      if (rawVal.trim() === "") {
        setLocalWidth("");
        if (resizeSettings.maintainAspectRatio) {
          setLocalHeight("");
        }
        return;
      }

      const parsed = Number(rawVal);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setLocalWidth(rawVal);
        return;
      }

      if (
        resizeSettings.maintainAspectRatio &&
        originalDimensions.width > 0 &&
        originalDimensions.height > 0
      ) {
        const pair = computeLinkedPair(
          "width",
          parsed,
          originalDimensions.width,
          originalDimensions.height
        );
        setLocalWidth(parsed > MAX_DIMENSION || pair.width !== Math.round(parsed) ? String(pair.width) : rawVal);
        setLocalHeight(String(pair.height));
        scheduleCommit(pair.width, pair.height);
        return;
      }

      const nextWidth = clampDimension(parsed);
      setLocalWidth(parsed > MAX_DIMENSION ? String(nextWidth) : rawVal);

      const currentH = Number(localHeight);
      if (Number.isFinite(currentH) && currentH > 0) {
        scheduleCommit(nextWidth, clampDimension(currentH));
      }
    },
    [
      cancelPendingCommit,
      scheduleCommit,
      resizeSettings.maintainAspectRatio,
      originalDimensions.width,
      originalDimensions.height,
      localHeight,
    ]
  );

  const handleHeightChange = useCallback(
    (rawVal: string) => {
      lastEditedRef.current = "height";
      cancelPendingCommit();

      if (rawVal.trim() === "") {
        setLocalHeight("");
        if (resizeSettings.maintainAspectRatio) {
          setLocalWidth("");
        }
        return;
      }

      const parsed = Number(rawVal);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setLocalHeight(rawVal);
        return;
      }

      if (
        resizeSettings.maintainAspectRatio &&
        originalDimensions.width > 0 &&
        originalDimensions.height > 0
      ) {
        const pair = computeLinkedPair(
          "height",
          parsed,
          originalDimensions.width,
          originalDimensions.height
        );
        setLocalHeight(parsed > MAX_DIMENSION || pair.height !== Math.round(parsed) ? String(pair.height) : rawVal);
        setLocalWidth(String(pair.width));
        scheduleCommit(pair.width, pair.height);
        return;
      }

      const nextHeight = clampDimension(parsed);
      setLocalHeight(parsed > MAX_DIMENSION ? String(nextHeight) : rawVal);

      const currentW = Number(localWidth);
      if (Number.isFinite(currentW) && currentW > 0) {
        scheduleCommit(clampDimension(currentW), nextHeight);
      }
    },
    [
      cancelPendingCommit,
      scheduleCommit,
      resizeSettings.maintainAspectRatio,
      originalDimensions.width,
      originalDimensions.height,
      localWidth,
    ]
  );

  const handleBlur = useCallback(() => {
    if (pendingCommitRef.current) {
      const { width, height } = pendingCommitRef.current;
      commitNow(width, height);
      setLocalWidth(String(width));
      setLocalHeight(String(height));
      return;
    }

    const parsedW = Number(localWidth);
    const parsedH = Number(localHeight);
    const validW = Number.isFinite(parsedW) && parsedW >= MIN_DIMENSION;
    const validH = Number.isFinite(parsedH) && parsedH >= MIN_DIMENSION;

    if (!validW || !validH) {
      const fallbackW = resizeSettings.width || originalDimensions.width || 1;
      const fallbackH = resizeSettings.height || originalDimensions.height || 1;
      setLocalWidth(String(fallbackW));
      setLocalHeight(String(fallbackH));
    }
  }, [
    commitNow,
    localWidth,
    localHeight,
    resizeSettings.width,
    resizeSettings.height,
    originalDimensions.width,
    originalDimensions.height,
  ]);

  const handleToggleAspectRatio = useCallback(() => {
    const nextLocked = !resizeSettings.maintainAspectRatio;
    cancelPendingCommit();

    if (
      nextLocked &&
      originalDimensions.width > 0 &&
      originalDimensions.height > 0
    ) {
      const axis = lastEditedRef.current;
      const baseValue =
        axis === "height"
          ? Number(localHeight) || resizeSettings.height || originalDimensions.height
          : Number(localWidth) || resizeSettings.width || originalDimensions.width;

      const pair = computeLinkedPair(
        axis,
        baseValue,
        originalDimensions.width,
        originalDimensions.height
      );
      setLocalWidth(String(pair.width));
      setLocalHeight(String(pair.height));
      updateResizeOptions({
        maintainAspectRatio: true,
        width: pair.width,
        height: pair.height,
      });
      return;
    }

    updateResizeOption("maintainAspectRatio", nextLocked);
  }, [
    cancelPendingCommit,
    resizeSettings.maintainAspectRatio,
    resizeSettings.width,
    resizeSettings.height,
    originalDimensions.width,
    originalDimensions.height,
    localWidth,
    localHeight,
  ]);

  const handlePresetScale = useCallback(
    (fraction: number) => {
      if (originalDimensions.width > 0 && originalDimensions.height > 0) {
        const w = clampDimension(originalDimensions.width * fraction);
        const h = clampDimension(originalDimensions.height * fraction);
        setLocalWidth(String(w));
        setLocalHeight(String(h));
        commitNow(w, h);
      }
    },
    [originalDimensions.width, originalDimensions.height, commitNow]
  );

  return {
    originalDimensions,
    localWidth,
    localHeight,
    handleWidthChange,
    handleHeightChange,
    handleBlur,
    handleToggleAspectRatio,
    handlePresetScale,
  };
}
