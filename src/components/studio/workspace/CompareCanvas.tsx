import { cn } from "../../../lib/utils";
import { CodeIcon } from "lucide-preact";
import { useCompareGestures } from "../../../hooks/useCompareGestures";
import { CompareZoomControls } from "./compare/CompareZoomControls";
import { CompareStatsOverlay } from "./compare/CompareStatsOverlay";

interface CompareCanvasProps {
  originalSrc: string;
  resultSrc: string;
  originalLabel?: string;
  resultLabel?: string;
  class?: string;
  originalSizeText?: string;
  compressedSizeText?: string;
  savedPercentText?: string;
  savedPercent?: number;
  isIncrease?: boolean;
}

export function CompareCanvas({
  originalSrc,
  resultSrc,
  originalLabel = "",
  resultLabel = "",
  class: className,
  originalSizeText,
  compressedSizeText,
  savedPercentText,
  savedPercent,
  isIncrease,
}: CompareCanvasProps) {
  const {
    zoom,
    isPanningState,
    isSliderDragging,
    containerRef,
    zoomIn,
    zoomOut,
    resetView,
    pointerHandlers,
  } = useCompareGestures();

  return (
    <div
      ref={containerRef}
      class={cn(
        "relative w-full aspect-video rounded-lg overflow-hidden select-none touch-none group/canvas",
        isPanningState ? "cursor-grabbing" : isSliderDragging ? "cursor-col-resize" : "cursor-grab",
        className
      )}
      {...pointerHandlers}
      style={{
        backgroundImage: "url('/img/checkerboard_small.webp')",
        backgroundRepeat: "repeat",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
      }}
    >
      {/* Layer 1: Result Image */}
      <div
        style={{
          transform: "translate(var(--pan-x, 0px), var(--pan-y, 0px)) scale(var(--zoom, 1))",
          transformOrigin: "center center",
        }}
        class="absolute inset-0 flex items-center justify-center pointer-events-none will-change-transform"
      >
        <img
          src={resultSrc}
          alt="Resultado"
          class="w-full h-full object-contain select-none pointer-events-none"
          draggable={false}
          style={{ WebkitTouchCallout: "none" }}
        />
      </div>

      {/* Layer 2: Original Image */}
      <div
        style={{
          transform: "translate(var(--pan-x, 0px), var(--pan-y, 0px)) scale(var(--zoom, 1))",
          transformOrigin: "center center",
          clipPath: "inset(0 calc(100% - var(--clip-pos, 50%)) 0 0)",
        }}
        class="absolute inset-0 flex items-center justify-center pointer-events-none will-change-transform"
      >
        <img
          src={originalSrc}
          alt="Original"
          class="w-full h-full object-contain select-none pointer-events-none"
          draggable={false}
          style={{ WebkitTouchCallout: "none" }}
        />
      </div>

      {/* Slider Split Line */}
      <div
        class="absolute top-0 bottom-0 bg-editorial z-20 pointer-events-none will-change-[left] -translate-x-1/2 shadow-[0_0_6px_rgba(0,0,0,0.8),0_0_2px_rgba(0,0,0,0.9)]"
        style={{ left: "var(--slider-pos, 50%)", width: "2px" }}
      >
        <div class="slider-drag-line absolute top-0 bottom-0 -left-6 -right-6 cursor-col-resize pointer-events-auto touch-none" />
        <div
          class={cn(
            "slider-drag-handle absolute top-1/2 left-1/2 -translate-y-1/2 -translate-x-1/2 size-9 rounded-full bg-editorial text-obsidian flex items-center justify-center cursor-col-resize pointer-events-auto z-20 group transition-transform duration-150 touch-none shadow-lg",
            isSliderDragging ? "scale-115" : "hover:scale-110 active:scale-95"
          )}
        >
          <CodeIcon class="size-4 text-obsidian stroke-[2.2]" />
        </div>
      </div>

      {/* Stats Overlay */}
      <CompareStatsOverlay
        originalSizeText={originalSizeText}
        compressedSizeText={compressedSizeText}
        savedPercent={savedPercent}
        savedPercentText={savedPercentText}
        isIncrease={isIncrease}
      />

      {/* Control zoom indicators */}
      <CompareZoomControls
        zoom={zoom}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onReset={resetView}
      />

      {/* Top image labels */}
      <div class="absolute top-3 left-3 z-20 pointer-events-none">
        <span class="px-2.5 py-1 rounded-full text-[10px] font-mono bg-obsidian/80 text-text-secondary border border-border-subtle backdrop-blur-md shadow-sm">
          {originalLabel}
        </span>
      </div>
      <div class="absolute top-3 right-3 z-20 pointer-events-none">
        <span class="px-2.5 py-1 rounded-full text-[10px] font-mono bg-primary/15 text-text-emerald border border-primary/30 backdrop-blur-md shadow-sm">
          {resultLabel}
        </span>
      </div>
    </div>
  );
}
