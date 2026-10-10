import type { Ref } from "preact";

interface Props {
  originalSrc: string;
  resultSrc?: string;
  originalImgRef: Ref<HTMLImageElement>;
  resultCanvasRef?: Ref<HTMLCanvasElement>;
  hasEdits?: boolean;
  activeTool?: "none" | "picker" | "erase" | "restore";
  viewMode?: "split" | "cutout";
}

export function CompareLayers({
  originalSrc,
  resultSrc,
  originalImgRef,
  resultCanvasRef,
  hasEdits = false,
  activeTool = "none",
  viewMode = "split",
}: Props) {
  const showCanvas = resultCanvasRef && (hasEdits || activeTool !== "none");
  const isCutoutOnly = viewMode === "cutout";

  return (
    <>
      {/* Layer 1: Result Canvas or Image */}
      <div
        style={{
          transform: "translate(var(--pan-x, 0px), var(--pan-y, 0px)) scale(var(--zoom, 1))",
          transformOrigin: "center center",
        }}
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
          transform: "translate(var(--pan-x, 0px), var(--pan-y, 0px)) scale(var(--zoom, 1))",
          transformOrigin: "center center",
          clipPath: isCutoutOnly ? "inset(0 100% 0 0)" : "inset(0 calc(100% - var(--clip-pos, 50%)) 0 0)",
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
    </>
  );
}

export default CompareLayers;
