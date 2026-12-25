import type { ComponentChildren, Ref } from "preact";
import type { SamHoverMask, SamPoint } from "../../../../lib/stores/bgRemovalStore";
import { SamPointMarkers } from "./SamPointMarkers";
import { SamHoverOverlay } from "./SamHoverOverlay";
import type { CompareActiveTool } from "../../../../hooks/useCompareCanvasTools";

interface Props {
  originalSrc: string;
  resultSrc?: string;
  originalImgRef: Ref<HTMLImageElement>;
  resultCanvasRef?: Ref<HTMLCanvasElement>;
  hasEdits?: boolean;
  activeTool?: CompareActiveTool;
  viewMode?: "split" | "cutout";
  samPoints?: SamPoint[];
  samHover?: SamHoverMask | null;
  originalWidth?: number;
  originalHeight?: number;
  containerWidth?: number;
  containerHeight?: number;
  overlay?: ComponentChildren;
}

export function CompareLayers({
  originalSrc,
  resultSrc,
  originalImgRef,
  resultCanvasRef,
  hasEdits = false,
  activeTool = "none",
  viewMode = "split",
  samPoints = [],
  samHover = null,
  originalWidth = 0,
  originalHeight = 0,
  containerWidth = 0,
  containerHeight = 0,
  overlay,
}: Props) {
  const showCanvas = resultCanvasRef && (hasEdits || activeTool !== "none");
  const isCutoutOnly = viewMode === "cutout";
  const transformStyle = {
    transform:
      "translate(var(--pan-x, 0px), var(--pan-y, 0px)) scale(var(--zoom, 1))",
    transformOrigin: "center center",
  };

  return (
    <>
      {/* Layer 1: Result Canvas or Image */}
      <div
        style={transformStyle}
        class="absolute inset-0 flex items-center justify-center pointer-events-none"
      >
        {showCanvas ? (
          <canvas
            ref={resultCanvasRef}
            class="w-full h-full object-contain select-none pointer-events-none"
            style={{ imageRendering: "-webkit-optimize-contrast" }}
          />
        ) : (
          <img
            src={resultSrc || originalSrc}
            alt="Resultado"
            class="w-full h-full object-contain select-none pointer-events-none"
            draggable={false}
            style={{ WebkitTouchCallout: "none" }}
          />
        )}
      </div>

      {/* Layer 2: Original Image with comparison clip-path */}
      <div
        style={{
          ...transformStyle,
          clipPath: isCutoutOnly
            ? "inset(0 100% 0 0)"
            : "inset(0 calc(100% - var(--clip-pos, 50%)) 0 0)",
          opacity: isCutoutOnly ? 0 : 1,
        }}
        class="absolute inset-0 flex items-center justify-center pointer-events-none"
      >
        <img
          ref={originalImgRef}
          src={originalSrc}
          alt="Original"
          class="w-full h-full object-contain select-none pointer-events-none"
          draggable={false}
          style={{ WebkitTouchCallout: "none" }}
        />
      </div>

      {/* Layer 3: Live SlimSAM hover mask (primary overlay) */}
      <SamHoverOverlay hover={samHover} viewMode={viewMode} />

      {/* Layer 3b: zoom/pan-aware overlay (AI wave loading effect) */}
      {overlay && (
        <div
          style={transformStyle}
          class="absolute inset-0 z-20 pointer-events-none"
        >
          {overlay}
        </div>
      )}

      {/* Layer 4: SlimSAM point markers (above both views) */}
      {samPoints.length > 0 && (
        <div
          style={transformStyle}
          class="absolute inset-0 pointer-events-none"
        >
          <SamPointMarkers
            points={samPoints}
            originalWidth={originalWidth}
            originalHeight={originalHeight}
            containerWidth={containerWidth}
            containerHeight={containerHeight}
          />
        </div>
      )}
    </>
  );
}

export default CompareLayers;
