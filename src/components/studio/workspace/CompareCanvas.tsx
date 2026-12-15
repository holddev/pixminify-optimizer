
import type { Ref } from "preact";
import { cn } from "../../../lib/utils";
import { useCompareGestures } from "../../../hooks/useCompareGestures";
import { useCompareCanvasTools } from "../../../hooks/useCompareCanvasTools";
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
  activeTool?: "none" | "picker" | "erase" | "restore";
  brushRadius?: number;
  viewMode?: "split" | "cutout";
  onColorPicked?: (coords: { imgX: number; imgY: number; clientX: number; clientY: number }) => void;
  onBrushStrokeStart?: () => void;
  onBrushStroke?: (coords: { imgX: number; imgY: number; radius: number; action: "erase" | "restore" }) => void;
  onBrushStrokeEnd?: () => void;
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
  } = useCompareGestures({ activeTool });

  const {
    originalImgRef,
    cursorRef,
    isHandActive,
    isInteractivePicker,
    isInteractiveBrush,
    pointerEvents,
  } = useCompareCanvasTools({
    containerRef,
    activeTool,
    brushRadius,
    isSpacePressed,
    pointerHandlers,
    onColorPicked,
    onBrushStrokeStart,
    onBrushStroke,
    onBrushStrokeEnd,
  });

  return (
    <div
      ref={containerRef}
      class={cn(
        "relative w-full aspect-video rounded-lg overflow-hidden select-none touch-none group/canvas",
        // Cursor logic — slider and panning take visual priority
        isSliderDragging
          ? "cursor-col-resize"
          : isPanningState
            ? "cursor-grabbing"
            : isHandActive
              ? "cursor-grab"
              : isInteractivePicker
                ? "cursor-crosshair"
                : isInteractiveBrush
                  ? "cursor-none"
                  : "cursor-grab",
        className
      )}
      {...pointerEvents}
      style={{
        backgroundImage: "url('/img/checkerboard_small.webp')",
        backgroundRepeat: "repeat",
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
      />

      {/* Slider Split Line */}
      <CompareSplitDivider isDragging={isSliderDragging} viewMode={viewMode} />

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
