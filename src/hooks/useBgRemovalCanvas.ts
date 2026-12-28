import { useEffect, useCallback, useRef } from "preact/hooks";
import type { UploadedImage } from "../types";
import { bgRemovalEngine } from "../services/bgRemovalEngine";
import {
  engineImageId,
  initImageInEngine,
  addColorSample,
  applyBrushStroke,
  finishBrushStroke,
  saveHistorySnapshot,
  applySamPoint,
  requestSamHover,
  clearSamHover,
} from "../lib/stores/bgRemovalStore";

interface UseBgRemovalCanvasOptions {
  selected: UploadedImage | null;
  brushSize: number;
}

/**
 * Manages the background removal canvas lifecycle and interaction events:
 * - Engine buffer binding via callback ref (handles dynamic <img> <-> <canvas> swaps)
 * - Image initialization inside the engine (skipped if same image is already loaded)
 * - Color sampling (Magic Wand flood-fill)
 * - Brush strokes (Erase / Restore) with history snapshots
 */
export function useBgRemovalCanvas({
  selected,
  brushSize,
}: UseBgRemovalCanvasOptions) {
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);

  // Callback ref guarantees the engine attaches whenever CompareLayers mounts a
  // fresh <canvas> (e.g. switching Color/Auto -> Objeto or toggling a manual tool).
  const resultCanvasRef = useCallback((el: HTMLCanvasElement | null) => {
    canvasElRef.current = el;
    if (el) {
      bgRemovalEngine.attachCanvas(el);
    } else {
      bgRemovalEngine.detachCanvas();
    }
  }, []);

  // Initialize engine only when active image differs from what is already loaded
  useEffect(() => {
    if (!selected?.file) return;

    if (engineImageId.peek() === selected.id && bgRemovalEngine.isReady) {
      if (canvasElRef.current) {
        bgRemovalEngine.attachCanvas(canvasElRef.current);
      }
      return;
    }

    let cancelled = false;
    initImageInEngine(selected.file, selected.id).then(() => {
      if (!cancelled && canvasElRef.current) {
        bgRemovalEngine.attachCanvas(canvasElRef.current);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selected?.id, selected?.file]);

  // Color picker click on CompareCanvas (Gotero)
  const handleColorPicked = useCallback(
    async ({ imgX, imgY }: { imgX: number; imgY: number }) => {
      if (!selected) return;
      await addColorSample(selected.id, selected.file, imgX, imgY);
    },
    [selected]
  );

  // SlimSAM point click on CompareCanvas (Selector de objetos)
  const handleSamClick = useCallback(
    async ({ imgX, imgY }: { imgX: number; imgY: number }) => {
      if (!selected) return;
      await applySamPoint(selected.id, selected.file, imgX, imgY);
    },
    [selected]
  );

  // SlimSAM live hover detection
  const handleSamHover = useCallback(
    ({ imgX, imgY }: { imgX: number; imgY: number }) => {
      if (!selected) return;
      requestSamHover(selected.id, selected.file, imgX, imgY);
    },
    [selected]
  );

  const handleSamLeave = useCallback(() => {
    clearSamHover();
  }, []);

  // Brush stroke starting -> record history snapshot for undo
  const handleBrushStrokeStart = useCallback(() => {
    saveHistorySnapshot();
  }, []);

  // Manual brush stroke on CompareCanvas (Synchronous 0ms)
  const handleBrushStroke = useCallback(
    ({
      imgX,
      imgY,
      radius,
      action,
    }: {
      imgX: number;
      imgY: number;
      radius: number;
      action: "erase" | "restore";
    }) => {
      if (!selected) return;
      applyBrushStroke(
        selected.id,
        selected.file,
        imgX,
        imgY,
        radius || brushSize,
        action
      );
    },
    [selected, brushSize]
  );

  // Stroke finished -> debounced export for download button
  const handleBrushStrokeEnd = useCallback(() => {
    if (selected) {
      finishBrushStroke(selected.id);
    }
  }, [selected]);

  return {
    resultCanvasRef,
    handleColorPicked,
    handleBrushStrokeStart,
    handleBrushStroke,
    handleBrushStrokeEnd,
    handleSamClick,
    handleSamHover,
    handleSamLeave,
  };
}

export default useBgRemovalCanvas;
