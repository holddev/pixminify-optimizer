import type { RefObject } from "preact";
import { MinusIcon, PlusIcon, SearchIcon } from "lucide-preact";
import { cn } from "../../../lib/utils";
import type { ElementSize } from "../../../hooks/useElementSize";

export const MIN_LOUPE_ZOOM = 100;
export const MAX_LOUPE_ZOOM = 500;
export const DEFAULT_LOUPE_ZOOM = 200;

export function clampLoupeZoom(value: number): number {
  return Math.max(MIN_LOUPE_ZOOM, Math.min(MAX_LOUPE_ZOOM, value));
}

export interface DemoLoupeOverlayProps {
  originalSrc: string;
  optimizedSrc: string;
  format: string;
  loupeZoom: number;
  loupePos: { x: number; y: number };
  stageSize: ElementSize;
  loupeVpSize: ElementSize;
  loupeVpRef: RefObject<HTMLDivElement>;
  isDraggingLoupe: boolean;
  onAdjustZoom: (delta: number) => void;
  onResetZoom: () => void;
}

export function DemoLoupeOverlay({
  originalSrc,
  optimizedSrc,
  format,
  loupeZoom,
  loupePos,
  stageSize,
  loupeVpSize,
  loupeVpRef,
  isDraggingLoupe,
  onAdjustZoom,
  onResetZoom,
}: DemoLoupeOverlayProps) {
  const zoomFactor = loupeZoom / 100;
  const stageW = stageSize.width || 720;
  const stageH = stageSize.height || 450;
  const vpW = loupeVpSize.width || 240;
  const vpH = loupeVpSize.height || 168;

  // Tamaño exacto del área de la foto que cabe dentro de la lupa
  const rectW = Math.min(stageW, vpW / zoomFactor);
  const rectH = Math.min(stageH, vpH / zoomFactor);

  // Centro clamped para no mostrar bordes vacíos al acercarse a las esquinas
  const rawX = (loupePos.x / 100) * stageW;
  const rawY = (loupePos.y / 100) * stageH;
  const focusX = Math.max(rectW / 2, Math.min(stageW - rectW / 2, rawX));
  const focusY = Math.max(rectH / 2, Math.min(stageH - rectH / 2, rawY));

  const zoomedW = stageW * zoomFactor;
  const zoomedH = stageH * zoomFactor;
  const offsetX = vpW / 2 - focusX * zoomFactor;
  const offsetY = vpH / 2 - focusY * zoomFactor;

  // Si el área inspeccionada está en la esquina inferior derecha, mover la lupa a la izquierda
  const dockLeft = focusX > stageW * 0.56 && focusY > stageH * 0.48;

  const zoomedImgStyle = {
    width: `${zoomedW}px`,
    height: `${zoomedH}px`,
    transform: `translate3d(${offsetX}px, ${offsetY}px, 0)`,
  };

  return (
    <>
      {/* Recuadro exacto del área que se está ampliando */}
      <div
        class={cn(
          "pointer-events-none absolute z-10 rounded-lg border border-primary/90 bg-primary/[0.06] shadow-[0_0_0_1px_rgba(7,13,10,0.75),0_8px_24px_rgba(0,0,0,0.35)]",
          !isDraggingLoupe && "transition-[width,height] duration-150"
        )}
        style={{
          width: `${rectW}px`,
          height: `${rectH}px`,
          left: `${focusX - rectW / 2}px`,
          top: `${focusY - rectH / 2}px`,
        }}
        aria-hidden="true"
      >
        <div class="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-primary/60" />
        <span class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-1.5 rounded-full bg-primary shadow-[0_0_6px_rgba(61,187,154,0.9)]" />
      </div>

      {/* Ventana de Lupa comparativa (compacta en móvil y se reubica si tapa el punto inspeccionado) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
        class={cn(
          "absolute bottom-2 sm:bottom-3 z-20 w-32 sm:w-60 rounded-xl sm:rounded-2xl border border-primary/50 bg-obsidian/95 shadow-[0_18px_48px_rgba(0,0,0,0.72)] overflow-hidden cursor-default flex flex-col transition-[left,right] duration-200",
          dockLeft ? "left-2 sm:left-3" : "right-2 sm:right-3"
        )}
      >
        {/* Viewport ampliado: Mitad Original / Mitad Optimizada */}
        <div
          ref={loupeVpRef}
          class="relative w-full h-20 sm:h-42 overflow-hidden bg-obsidian"
        >
          {/* Mitad derecha: Optimizada */}
          <div class="absolute inset-0 overflow-hidden">
            <img
              src={optimizedSrc}
              alt={`Optimizada al ${loupeZoom}%`}
              class="block max-w-none object-cover pointer-events-none will-change-transform"
              style={zoomedImgStyle}
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          </div>

          {/* Mitad izquierda: Original */}
          <div
            class="absolute inset-0 overflow-hidden"
            style={{ clipPath: "inset(0 50% 0 0)" }}
          >
            <img
              src={originalSrc}
              alt={`Original al ${loupeZoom}%`}
              class="block max-w-none object-cover pointer-events-none will-change-transform"
              style={zoomedImgStyle}
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          </div>

          {/* Divisor central 50/50 */}
          <div
            class="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-primary/85 shadow-[0_0_8px_rgba(61,187,154,0.8)]"
            aria-hidden="true"
          />

          {/* Micro-etiquetas de comparación en esquinas inferiores */}
          <span class="pointer-events-none absolute bottom-1 left-1 sm:bottom-1.5 sm:left-1.5 px-1 sm:px-1.5 py-0.5 rounded bg-obsidian/80 backdrop-blur-sm text-[8px] sm:text-[9px] font-mono text-editorial/85 border border-white/10">
            Original
          </span>
          <span class="pointer-events-none absolute bottom-1 right-1 sm:bottom-1.5 sm:right-1.5 px-1 sm:px-1.5 py-0.5 rounded bg-obsidian/80 backdrop-blur-sm text-[8px] sm:text-[9px] font-mono text-primary border border-primary/30">
            {format}
          </span>
        </div>

        {/* Barra inferior separada con controles de zoom (- / % / +) */}
        <div class="flex items-center justify-between gap-1.5 sm:gap-2 px-1.5 sm:px-2.5 py-1 sm:py-1.5 bg-obsidian-lighter border-t border-editorial/10">
          <button
            type="button"
            onClick={onResetZoom}
            title={`Restablecer zoom a ${DEFAULT_LOUPE_ZOOM}%`}
            class="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-mono font-semibold text-primary hover:text-editorial transition-colors cursor-pointer"
          >
            <SearchIcon class="size-2.5 sm:size-3" />
            <span>{loupeZoom}%</span>
          </button>

          <div class="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAdjustZoom(-50)}
              disabled={loupeZoom <= MIN_LOUPE_ZOOM}
              title="Reducir zoom"
              aria-label="Reducir zoom"
              class="size-5 sm:size-6 rounded-md sm:rounded-lg bg-editorial/10 hover:bg-primary hover:text-on-primary text-editorial flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
            >
              <MinusIcon class="size-3 sm:size-3.5 stroke-[2.4]" />
            </button>
            <button
              type="button"
              onClick={() => onAdjustZoom(50)}
              disabled={loupeZoom >= MAX_LOUPE_ZOOM}
              title="Aumentar zoom"
              aria-label="Aumentar zoom"
              class="size-5 sm:size-6 rounded-md sm:rounded-lg bg-editorial/10 hover:bg-primary hover:text-on-primary text-editorial flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
            >
              <PlusIcon class="size-3 sm:size-3.5 stroke-[2.4]" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
