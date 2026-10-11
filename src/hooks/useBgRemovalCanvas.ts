import { useEffect, useCallback, useRef } from "preact/hooks";
import type { UploadedImage } from "../types";
import { bgRemovalEngine } from "../services/bgRemovalEngine";
import {
  initImageInEngine,
  addColorSample,
  applyBrushStroke,
  finishBrushStroke,
  saveHistorySnapshot,
} from "../lib/stores/bgRemovalStore";

interface UseBgRemovalCanvasOptions {
  selected: UploadedImage | null;
  brushSize: number;
}

/**
 * Manages the background removal canvas lifecycle and interaction events:
 * - Engine buffer binding to the canvas element
 * - Image initialization inside the engine
 * - Color sampling (Magic Wand flood-fill)
 * - Brush strokes (Erase / Restore) with history snapshots
 */
export function useBgRemovalCanvas({
  selected,
  brushSize,
}: UseBgRemovalCanvasOptions) {
  const resultCanvasRef = useRef<HTMLCanvasElement>(null);

  // Initialize engine when active image changes
  useEffect(() => {
    if (selected?.file) {
      initImageInEngine(selected.file).then(() => {
        if (resultCanvasRef.current) {
          bgRemovalEngine.attachCanvas(resultCanvasRef.current);
        }
      });
    }
  }, [selected?.id, selected?.file]);

  // Keep canvas attached whenever ref is mounted
  useEffect(() => {
    if (resultCanvasRef.current && bgRemovalEngine.isReady) {
      bgRemovalEngine.attachCanvas(resultCanvasRef.current);
    }
  });

  // Color picker click on CompareCanvas (Gotero)
  const handleColorPicked = useCallback(
    async ({ imgX, imgY }: { imgX: number; imgY: number }) => {
      if (!selected) return;
      await addColorSample(selected.id, selected.file, imgX, imgY);
    },
    [selected]
  );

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
  };
}

export default useBgRemovalCanvas;
