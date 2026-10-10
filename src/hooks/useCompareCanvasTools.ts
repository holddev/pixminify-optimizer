
import { useRef, useCallback, useEffect } from "preact/hooks";
import type { RefObject } from "preact";
import { getLetterboxImageCoords } from "../utils/geometry";

interface UseCompareCanvasToolsProps {
  containerRef: RefObject<HTMLDivElement>;
  activeTool?: "none" | "picker" | "erase" | "restore";
  brushRadius?: number;
  isSpacePressed?: boolean;
  pointerHandlers: {
    onPointerDown: (e: PointerEvent) => void;
    onPointerMove: (e: PointerEvent) => void;
    onPointerUp: (e: PointerEvent) => void;
    onPointerCancel: (e: PointerEvent) => void;
  };
  onColorPicked?: (coords: { imgX: number; imgY: number; clientX: number; clientY: number }) => void;
  onBrushStrokeStart?: () => void;
  onBrushStroke?: (coords: { imgX: number; imgY: number; radius: number; action: "erase" | "restore" }) => void;
  onBrushStrokeEnd?: () => void;
}

export function useCompareCanvasTools({
  containerRef,
  activeTool = "none",
  brushRadius = 35,
  isSpacePressed = false,
  pointerHandlers,
  onColorPicked,
  onBrushStrokeStart,
  onBrushStroke,
  onBrushStrokeEnd,
}: UseCompareCanvasToolsProps) {
  const originalImgRef = useRef<HTMLImageElement>(null);
  const isPaintingRef = useRef(false);
  const cursorRef = useRef<HTMLDivElement>(null);

  const isHandActive = activeTool === "none" || isSpacePressed;
  const isInteractivePicker = activeTool === "picker" && !isSpacePressed;
  const isInteractiveBrush = (activeTool === "erase" || activeTool === "restore") && !isSpacePressed;
  const isToolActive = (isInteractiveBrush || isInteractivePicker) && !isSpacePressed;

  // Hide custom cursor whenever tool is not brush
  useEffect(() => {
    if (!isInteractiveBrush && cursorRef.current) {
      cursorRef.current.style.display = "none";
    }
  }, [isInteractiveBrush]);

  const handlePointerDown = useCallback((e: PointerEvent) => {
    const target = e.target as HTMLElement;

    // 1. Buttons & UI controls always handle themselves
    if (target.closest("button") || target.closest("[data-no-brush]")) return;

    // 2. Slider elements: delegate to gesture handler
    if (target.closest(".slider-drag-handle") || target.closest(".slider-drag-line")) {
      pointerHandlers.onPointerDown(e);
      return;
    }

    // 3. Tool action: left-click only, not spacebar, not middle-click
    if (isToolActive && e.button === 0) {
      const coords = getLetterboxImageCoords(e.clientX, e.clientY, originalImgRef.current, brushRadius);
      if (coords) {
        if (isInteractivePicker) {
          onColorPicked?.({
            imgX: coords.imgX,
            imgY: coords.imgY,
            clientX: e.clientX,
            clientY: e.clientY,
          });
          return; // Picker is a single click
        }
        if (isInteractiveBrush && (activeTool === "erase" || activeTool === "restore")) {
          isPaintingRef.current = true;
          onBrushStrokeStart?.();
          onBrushStroke?.({
            imgX: coords.imgX,
            imgY: coords.imgY,
            radius: coords.radius,
            action: activeTool,
          });
          return; // Brush stroke started
        }
      }
    }

    // 4. Gesture handler (pan, pinch, double-tap)
    pointerHandlers.onPointerDown(e);
  }, [pointerHandlers, isToolActive, isInteractivePicker, isInteractiveBrush, activeTool, brushRadius, onColorPicked, onBrushStrokeStart, onBrushStroke]);

  const handlePointerMove = useCallback((e: PointerEvent) => {
    const target = e.target as HTMLElement;
    const isOverControl = Boolean(
      target.closest("button") ||
      target.closest("[data-no-brush]") ||
      target.closest(".slider-drag-handle") ||
      target.closest(".slider-drag-line")
    );

    // Track zero-state brush cursor directly on DOM without useState
    if (cursorRef.current && isInteractiveBrush) {
      if (isOverControl) {
        cursorRef.current.style.display = "none";
      } else if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        cursorRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        cursorRef.current.style.display = "block";
      }
    }

    // Handle active painting (brush stroke in progress)
    if (isPaintingRef.current && isInteractiveBrush) {
      const coords = getLetterboxImageCoords(e.clientX, e.clientY, originalImgRef.current, brushRadius);
      if (coords && (activeTool === "erase" || activeTool === "restore")) {
        onBrushStroke?.({
          imgX: coords.imgX,
          imgY: coords.imgY,
          radius: coords.radius,
          action: activeTool,
        });
      }
      return; // Don't also pan while painting
    }

    // Gesture handler (slider drag, pan, pinch)
    pointerHandlers.onPointerMove(e);
  }, [pointerHandlers, isInteractiveBrush, activeTool, brushRadius, containerRef, onBrushStroke]);

  const handlePointerUp = useCallback((e: PointerEvent) => {
    if (isPaintingRef.current) {
      isPaintingRef.current = false;
      onBrushStrokeEnd?.();
      return;
    }
    pointerHandlers.onPointerUp(e);
  }, [pointerHandlers, onBrushStrokeEnd]);

  const handlePointerCancel = useCallback((e: PointerEvent) => {
    if (isPaintingRef.current) {
      isPaintingRef.current = false;
      onBrushStrokeEnd?.();
    }
    if (cursorRef.current) {
      cursorRef.current.style.display = "none";
    }
    pointerHandlers.onPointerCancel(e);
  }, [pointerHandlers, onBrushStrokeEnd]);

  const handleMouseLeave = useCallback(() => {
    if (isPaintingRef.current) {
      isPaintingRef.current = false;
      onBrushStrokeEnd?.();
    }
    if (cursorRef.current) {
      cursorRef.current.style.display = "none";
    }
  }, [onBrushStrokeEnd]);

  return {
    originalImgRef,
    cursorRef,
    isHandActive,
    isInteractivePicker,
    isInteractiveBrush,
    pointerEvents: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onMouseLeave: handleMouseLeave,
    },
  };
}

export default useCompareCanvasTools;
