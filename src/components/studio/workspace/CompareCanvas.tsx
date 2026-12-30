
import type { ComponentChildren, Ref } from "preact";
import { cn } from "../../../lib/utils";
import { useElementSize } from "../../../hooks/useElementSize";
import { useCompareGestures } from "../../../hooks/useCompareGestures";
import {
  useCompareCanvasTools,
  type CompareActiveTool,
} from "../../../hooks/useCompareCanvasTools";
import type { SamHoverMask, SamPoint } from "../../../lib/stores/bgRemovalStore";
import { CompareLayers } from "./compare/CompareLayers";
import { CompareSplitDivider } from "./compare/CompareSplitDivider";
import { CompareBrushCursor } from "./compare/CompareBrushCursor";
import { CompareStatsOverlay } from "./compare/CompareStatsOverlay";
import { CompareZoomControls } from "./compare/CompareZoomControls";

interface CompareCanvasProps {
  originalSrc: string;
  resultSrc?: string;
  resultCanvasRef?: Ref<HTMLCanvasElement>;
  originalLabel?: string;
  resultLabel?: string;
  /** Compact result label (e.g. just the format) shown on small screens. */
  resultLabelShort?: string;
  class?: string;
  originalSize?: number | string;
  compressedSize?: number | string;
  originalSizeText?: string;
  compressedSizeText?: string;
  originalBytes?: number;
  compressedBytes?: number;
  savedPercentText?: string;
  savedPercent?: number;
  isIncrease?: boolean;
  hasEdits?: boolean;
  // Interactive Masking & Picking Extensions
  activeTool?: CompareActiveTool;
  brushRadius?: number;
  viewMode?: "split" | "cutout";
  onColorPicked?: (coords: { imgX: number; imgY: number; clientX: number; clientY: number }) => void;
  onBrushStrokeStart?: () => void;
  onBrushStroke?: (coords: { imgX: number; imgY: number; radius: number; action: "erase" | "restore" }) => void;
  onBrushStrokeEnd?: () => void;
  onSamClick?: (coords: { imgX: number; imgY: number; clientX: number; clientY: number }) => void;
  /** Live object detection while the cursor moves over the canvas. */
  onSamHover?: (coords: { imgX: number; imgY: number; clientX: number; clientY: number }) => void;
  onSamLeave?: () => void;
  /** SlimSAM point markers drawn over the resulting image. */
  samPoints?: SamPoint[];
  /** SlimSAM live hover mask overlay. */
  samHover?: SamHoverMask | null;
  originalWidth?: number;
  originalHeight?: number;
  /** Bloquea zoom/pan (p. ej. mientras se procesa con IA) */
  locked?: boolean;
  /** Overlay que sigue el zoom/pan de la imagen (p. ej. onda de partículas). */
  overlay?: ComponentChildren;
}

export function CompareCanvas({
  originalSrc,
  resultSrc,
  resultCanvasRef,
  originalLabel = "",
  resultLabel = "",
  resultLabelShort,
  class: className,
  originalSize,
  compressedSize,
  originalSizeText,
  compressedSizeText,
  originalBytes,
  compressedBytes,
  savedPercentText,
  savedPercent,
  isIncrease,
  hasEdits = false,
  activeTool = "none",
  brushRadius = 35,
  viewMode = "split",
  onColorPicked,
  onBrushStrokeStart,
  onBrushStroke,
  onBrushStrokeEnd,
  onSamClick,
  onSamHover,
  onSamLeave,
  samPoints = [],
  samHover = null,
  originalWidth,
  originalHeight,
  locked = false,
  overlay,
}: CompareCanvasProps) {
  const {
    zoom,
    isPanningState,
    isSliderDragging,
    isSpacePressed,
    containerRef,
    zoomIn,
    zoomOut,
    resetView,
    pointerHandlers,
  } = useCompareGestures({
    activeTool,
    disabled: locked,
    comparisonEnabled: viewMode === "split",
  });

  const {
    originalImgRef,
    cursorRef,
    isHandActive,
    isInteractivePicker,
    isInteractiveBrush,
    isSamActive,
    pointerEvents,
  } = useCompareCanvasTools({
    containerRef,
    activeTool,
    brushRadius,
    isSpacePressed,
    comparisonEnabled: viewMode === "split",
    pointerHandlers,
    onColorPicked,
    onBrushStrokeStart,
    onBrushStroke,
    onBrushStrokeEnd,
    onSamClick,
    onSamHover,
    onSamLeave,
  });

  // Size of the untransformed canvas area, used to place SlimSAM markers.
  const containerSize = useElementSize(containerRef);

  return (
    <div
      ref={containerRef}
      class={cn(
        "relative w-full aspect-video rounded-lg overflow-hidden select-none touch-none group/canvas checkerboard-surface",
        // Slider and panning take visual priority (split mode only)
        locked
          ? "cursor-progress"
          : viewMode === "split" && isSliderDragging
            ? "cursor-col-resize"
            : isPanningState
              ? "cursor-grabbing"
              : isHandActive
                ? "cursor-grab"
                : isInteractivePicker || isSamActive
                  ? "cursor-crosshair"
                  : isInteractiveBrush
                    ? "cursor-none"
                    : "cursor-grab",
        className
      )}
      {...(locked ? {} : pointerEvents)}
      style={{
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
      }}
    >
      {/* Zero-State Circle Cursor for Erase / Restore Brushes */}
      <CompareBrushCursor
        cursorRef={cursorRef}
        activeTool={activeTool}
        brushRadius={brushRadius}
      />

      {/* Comparison Layers: Result + Original with clip-path */}
      <CompareLayers
        originalSrc={originalSrc}
        resultSrc={resultSrc}
        originalImgRef={originalImgRef}
        resultCanvasRef={resultCanvasRef}
        hasEdits={hasEdits}
        activeTool={activeTool}
        viewMode={viewMode}
        samPoints={samPoints}
        samHover={samHover}
        originalWidth={originalWidth}
        originalHeight={originalHeight}
        containerWidth={containerSize.width}
        containerHeight={containerSize.height}
        overlay={overlay}
      />

      {/* Slider Split Line */}
      <CompareSplitDivider
        isDragging={isSliderDragging}
        viewMode={viewMode}
        onSliderDragStart={(e) => {
          // Dragging the divider overrides tool actions (brush/picker/SAM)
          // but only when the comparison slider exists (split mode).
          if (viewMode !== "split") return;
          pointerHandlers.onPointerDown(e as unknown as PointerEvent);
        }}
        onSliderDragMove={(e) => {
          if (viewMode !== "split") return;
          pointerHandlers.onPointerMove(e as unknown as PointerEvent);
        }}
        onSliderDragEnd={(e) => {
          if (viewMode !== "split") return;
          pointerHandlers.onPointerUp(e as unknown as PointerEvent);
        }}
      />

      {/* Stats Overlay */}
      <CompareStatsOverlay
        originalSize={originalSize}
        compressedSize={compressedSize}
        originalSizeText={originalSizeText}
        compressedSizeText={compressedSizeText}
        originalBytes={originalBytes}
        compressedBytes={compressedBytes}
        savedPercent={savedPercent}
        savedPercentText={savedPercentText}
        isIncrease={isIncrease}
      />

      {/* Control zoom indicators */}
      {!locked && (
        <CompareZoomControls
          zoom={zoom}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onReset={resetView}
        />
      )}

      {/* Top image labels */}
      {originalLabel && (
        <div class="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-20 pointer-events-none">
          <span class="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-mono bg-obsidian/80 text-text-secondary border border-border-subtle backdrop-blur-md shadow-sm whitespace-nowrap">
            {originalLabel}
          </span>
        </div>
      )}
      {resultLabel && (
        <div class="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-20 pointer-events-none">
          <span class="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-mono bg-primary/15 text-text-emerald border border-primary/30 backdrop-blur-md shadow-sm whitespace-nowrap">
            <span class="hidden sm:inline">{resultLabel}</span>
            <span class="sm:hidden">{resultLabelShort ?? resultLabel}</span>
          </span>
        </div>
      )}

    </div>
  );
}

export default CompareCanvas;
