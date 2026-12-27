import {
  cropCamera,
  cropRect,
  selectedAspectRatio,
  setCropRect,
  type NormalizedRect,
} from "../../../../lib/stores/cropWatermarkStore";
import { useCropBoxGestures } from "../../../../hooks/useCropBoxGestures";
import { type HandleDirection } from "../../../../utils/cropGeometry";
import { WatermarkLiveOverlay } from "./WatermarkLiveOverlay";
import { cn } from "../../../../lib/utils";

interface CropInteractiveBoxProps {
  imageWidth: number;
  imageHeight: number;
  stageWidth: number;
  containerRef: { current: HTMLDivElement | null };
  onDragEnd?: (finalRect: NormalizedRect) => void;
}

const HANDLES: {
  dir: HandleDirection;
  posStyle: Record<string, string>;
  anchorTranslate: string;
  cursorClass: string;
  dotClass: string;
}[] = [
  // Corners (anchored on exact vertices)
  {
    dir: "nw",
    posStyle: { top: "0", left: "0" },
    anchorTranslate: "translate(-50%, -50%)",
    cursorClass: "cursor-nwse-resize",
    dotClass: "size-3 rounded-full bg-editorial border border-primary shadow-lg",
  },
  {
    dir: "ne",
    posStyle: { top: "0", right: "0" },
    anchorTranslate: "translate(50%, -50%)",
    cursorClass: "cursor-nesw-resize",
    dotClass: "size-3 rounded-full bg-editorial border border-primary shadow-lg",
  },
  {
    dir: "se",
    posStyle: { bottom: "0", right: "0" },
    anchorTranslate: "translate(50%, 50%)",
    cursorClass: "cursor-nwse-resize",
    dotClass: "size-3 rounded-full bg-editorial border border-primary shadow-lg",
  },
  {
    dir: "sw",
    posStyle: { bottom: "0", left: "0" },
    anchorTranslate: "translate(-50%, 50%)",
    cursorClass: "cursor-nesw-resize",
    dotClass: "size-3 rounded-full bg-editorial border border-primary shadow-lg",
  },
  // Edges (anchored on exact edge midpoints)
  {
    dir: "n",
    posStyle: { top: "0", left: "50%" },
    anchorTranslate: "translate(-50%, -50%)",
    cursorClass: "cursor-ns-resize",
    dotClass: "w-6 h-2 rounded-full bg-editorial border border-primary shadow-md",
  },
  {
    dir: "s",
    posStyle: { bottom: "0", left: "50%" },
    anchorTranslate: "translate(-50%, 50%)",
    cursorClass: "cursor-ns-resize",
    dotClass: "w-6 h-2 rounded-full bg-editorial border border-primary shadow-md",
  },
  {
    dir: "w",
    posStyle: { top: "50%", left: "0" },
    anchorTranslate: "translate(-50%, -50%)",
    cursorClass: "cursor-ew-resize",
    dotClass: "w-2 h-6 rounded-full bg-editorial border border-primary shadow-md",
  },
  {
    dir: "e",
    posStyle: { top: "50%", right: "0" },
    anchorTranslate: "translate(50%, -50%)",
    cursorClass: "cursor-ew-resize",
    dotClass: "w-2 h-6 rounded-full bg-editorial border border-primary shadow-md",
  },
];

export function CropInteractiveBox({
  imageWidth,
  imageHeight,
  stageWidth,
  containerRef,
  onDragEnd,
}: CropInteractiveBoxProps) {
  const rect = cropRect.value;
  const aspectRatio = selectedAspectRatio.value;
  const zoom = cropCamera.value.zoom;
  const invZoom = 1 / Math.max(1, zoom);

  const { handlePointerDown } = useCropBoxGestures({
    cropRect: rect,
    aspectRatio,
    imageWidth,
    imageHeight,
    containerRef,
    onRectChange: setCropRect,
    onDragEnd,
  });

  const leftPct = `${rect.x * 100}%`;
  const topPct = `${rect.y * 100}%`;
  const widthPct = `${rect.width * 100}%`;
  const heightPct = `${rect.height * 100}%`;
  const cropDisplayWidth = Math.max(1, rect.width * stageWidth);
  const crispBorderPx = `${(1.5 * invZoom).toFixed(3)}px`;
  const crispGridPx = `${(1 * invZoom).toFixed(3)}px`;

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

      {/* ── CAPA 2: CAJA DE RECORTE INTERACTIVA Y TIRADORES ── */}
      <div class="absolute inset-0 pointer-events-none select-none z-20">
        <div
          class="absolute border-primary shadow-[0_0_15px_rgba(61,187,154,0.35)] pointer-events-auto touch-none"
          style={{
            left: leftPct,
            top: topPct,
            width: widthPct,
            height: heightPct,
            borderWidth: crispBorderPx,
            borderStyle: "solid",
          }}
        >
          {/* Move Region (Center Drag) */}
          <div
            class="absolute inset-0 cursor-move z-0"
            onPointerDown={(e) =>
              handlePointerDown("move", e as unknown as PointerEvent)
            }
          />

          {/* Live WYSIWYG Watermark Preview inside Crop Area */}
          <WatermarkLiveOverlay cropDisplayWidth={cropDisplayWidth} />

          {/* Regla de Tercios (3x3 con grosor constante en cualquier zoom) */}
          <div class="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 z-10">
            <div
              class="border-editorial/50"
              style={{ borderRightWidth: crispGridPx, borderBottomWidth: crispGridPx }}
            />
            <div
              class="border-editorial/50"
              style={{ borderRightWidth: crispGridPx, borderBottomWidth: crispGridPx }}
            />
            <div
              class="border-editorial/50"
              style={{ borderBottomWidth: crispGridPx }}
            />

            <div
              class="border-editorial/50"
              style={{ borderRightWidth: crispGridPx, borderBottomWidth: crispGridPx }}
            />
            <div
              class="border-editorial/50"
              style={{ borderRightWidth: crispGridPx, borderBottomWidth: crispGridPx }}
            />
            <div
              class="border-editorial/50"
              style={{ borderBottomWidth: crispGridPx }}
            />

            <div
              class="border-editorial/50"
              style={{ borderRightWidth: crispGridPx }}
            />
            <div
              class="border-editorial/50"
              style={{ borderRightWidth: crispGridPx }}
            />
          </div>

          {/* 8 Tiradores (counter-scaled by 1/zoom for constant crisp size) */}
          {HANDLES.map((h) => (
            <div
              key={h.dir}
              onPointerDown={(e) =>
                handlePointerDown(h.dir, e as unknown as PointerEvent)
              }
              class={cn(
                "group/handle absolute pointer-events-auto z-30 p-1.5 flex items-center justify-center",
                h.cursorClass
              )}
              style={{
                ...h.posStyle,
                transform: `${h.anchorTranslate} scale(${invZoom})`,
              }}
            >
              <span
                class={cn(
                  "block transition-transform duration-100 group-hover/handle:scale-115 group-active/handle:scale-120",
                  h.dotClass
                )}
              />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
