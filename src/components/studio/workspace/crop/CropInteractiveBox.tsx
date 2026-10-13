import type { NormalizedRect, AspectRatioPreset } from "../../../../lib/stores/cropWatermarkStore";
import { useCropBoxGestures } from "../../../../hooks/useCropBoxGestures";
import { type HandleDirection } from "../../../../utils/cropGeometry";
import { WatermarkLiveOverlay } from "./WatermarkLiveOverlay";
import { cn } from "../../../../lib/utils";

interface CropInteractiveBoxProps {
  cropRect: NormalizedRect;
  aspectRatio: AspectRatioPreset;
  imageWidth: number;
  imageHeight: number;
  containerRef: { current: HTMLDivElement | null };
  onRectChange: (newRect: NormalizedRect) => void;
}

const HANDLES: { dir: HandleDirection; posClass: string; cursorClass: string; isEdge?: boolean }[] = [
  // Corners (centered on the vertex corners)
  { dir: "nw", posClass: "-top-1.5 -left-1.5", cursorClass: "cursor-nwse-resize" },
  { dir: "ne", posClass: "-top-1.5 -right-1.5", cursorClass: "cursor-nesw-resize" },
  { dir: "se", posClass: "-bottom-1.5 -right-1.5", cursorClass: "cursor-nwse-resize" },
  { dir: "sw", posClass: "-bottom-1.5 -left-1.5", cursorClass: "cursor-nesw-resize" },
  // Edges (centered on edge midpoints)
  { dir: "n", posClass: "-top-1 left-1/2 -translate-x-1/2 w-6 h-2", cursorClass: "cursor-ns-resize", isEdge: true },
  { dir: "s", posClass: "-bottom-1 left-1/2 -translate-x-1/2 w-6 h-2", cursorClass: "cursor-ns-resize", isEdge: true },
  { dir: "w", posClass: "-left-1 top-1/2 -translate-y-1/2 w-2 h-6", cursorClass: "cursor-ew-resize", isEdge: true },
  { dir: "e", posClass: "-right-1 top-1/2 -translate-y-1/2 w-2 h-6", cursorClass: "cursor-ew-resize", isEdge: true },
];

export function CropInteractiveBox({
  cropRect,
  aspectRatio,
  imageWidth,
  imageHeight,
  containerRef,
  onRectChange,
}: CropInteractiveBoxProps) {
  const { handlePointerDown } = useCropBoxGestures({
    cropRect,
    aspectRatio,
    imageWidth,
    imageHeight,
    containerRef,
    onRectChange,
  });

  const leftPct = `${cropRect.x * 100}%`;
  const topPct = `${cropRect.y * 100}%`;
  const widthPct = `${cropRect.width * 100}%`;
  const heightPct = `${cropRect.height * 100}%`;

  return (
    <>
      {/* ── CAPA 1: MÁSCARA OSCURA PERIMETRAL (CLIPPED AL TAMAÑO DE LA IMAGEN) ── */}
      <div class="absolute inset-0 pointer-events-none select-none z-10 overflow-hidden rounded-lg">
        <div
          class="absolute"
          style={{
            left: leftPct,
            top: topPct,
            width: widthPct,
            height: heightPct,
            boxShadow: "0 0 0 9999px #1741357a",
          }}
        />
      </div>

      {/* ── CAPA 2: CAJA DE RECORTE INTERACTIVA Y TIRADORES (SIN OVERFLOW-HIDDEN PARA VISIBILIDAD TOTAL) ── */}
      <div class="absolute inset-0 pointer-events-none select-none z-20">
        <div
          class="absolute border-[1.5px] border-primary shadow-[0_0_15px_rgba(61,187,154,0.35)] pointer-events-auto touch-none"
          style={{
            left: leftPct,
            top: topPct,
            width: widthPct,
            height: heightPct,
          }}
        >
          {/* Move Region (Center Drag) */}
          <div
            class="absolute inset-0 cursor-move z-0"
            onPointerDown={(e) => handlePointerDown("move", e as unknown as PointerEvent)}
          />

          {/* Live Watermark Preview inside Crop Area */}
          <WatermarkLiveOverlay />

          {/* Regla de Tercios Activa Permanente (3x3 con líneas nítidas) */}
          <div class="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 z-10">
            <div class="border-r-[1.5px] border-b-[1.5px] border-editorial/50" />
            <div class="border-r-[1.5px] border-b-[1.5px] border-editorial/50" />
            <div class="border-b-[1.5px] border-editorial/50" />

            <div class="border-r-[1.5px] border-b-[1.5px] border-editorial/50" />
            <div class="border-r-[1.5px] border-b-[1.5px] border-editorial/50" />
            <div class="border-b-[1.5px] border-editorial/50" />

            <div class="border-r-[1.5px] border-editorial/50" />
            <div class="border-r-[1.5px] border-editorial/50" />
          </div>

          {/* 8 Tiradores Completamente Visibles (sin corte perimetral) */}
          {HANDLES.map((h) => {
            return (
              <div
                key={h.dir}
                onPointerDown={(e) => handlePointerDown(h.dir, e as unknown as PointerEvent)}
                class={cn(
                  "absolute pointer-events-auto z-30 transition-transform hover:scale-110 active:scale-115",
                  h.cursorClass,
                  h.posClass,
                  h.isEdge
                    ? "rounded-full bg-editorial border border-primary shadow-md"
                    : "size-3 rounded-full bg-editorial border border-primary shadow-lg"
                )}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}
