import { useEffect, useRef } from "preact/hooks";
import type { SamHoverMask } from "../../../../lib/stores/bgRemovalStore";

interface Props {
  hover: SamHoverMask | null;
  viewMode?: "split" | "cutout";
}

// Primary brand color (#3DBB9A) as RGB.
const PRIMARY = [61, 187, 154] as const;

/**
 * Live SlimSAM preview layer.
 *
 * The mask arrives at a capped resolution (<= 640px) and is stretched by the
 * browser to the same `object-contain` box as the image, so it stays aligned
 * with both the original and result layers under any zoom/pan.
 */
export function SamHoverOverlay({ hover, viewMode = "cutout" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hover) return;

    const { mask, width, height } = hover;
    if (width <= 0 || height <= 0 || mask.length !== width * height) return;

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const image = ctx.createImageData(width, height);
    const data = image.data;

    for (let y = 0; y < height; y++) {
      const row = y * width;

      for (let x = 0; x < width; x++) {
        const index = row + x;
        const value = mask[index];
        if (value === 0) continue;

        const edge =
          x === 0 ||
          y === 0 ||
          x === width - 1 ||
          y === height - 1 ||
          mask[index - 1] === 0 ||
          mask[index + 1] === 0 ||
          mask[index - width] === 0 ||
          mask[index + width] === 0;

        const p = index * 4;
        data[p] = PRIMARY[0];
        data[p + 1] = PRIMARY[1];
        data[p + 2] = PRIMARY[2];
        // Soft fill + crisp contour so the object reads at any zoom level.
        data[p + 3] = edge ? 215 : 72;
      }
    }

    ctx.putImageData(image, 0, 0);
  }, [hover]);

  if (!hover) return null;

  const transformStyle = {
    transform:
      "translate(var(--pan-x, 0px), var(--pan-y, 0px)) scale(var(--zoom, 1))",
    transformOrigin: "center center",
  };

  const clipPath =
    viewMode === "cutout"
      ? undefined
      : "inset(0 0 0 var(--clip-pos, 50%))";

  return (
    <div
      style={{ ...transformStyle, clipPath }}
      class="absolute inset-0 flex items-center justify-center pointer-events-none"
      data-sam-hover
    >
      <canvas
        ref={canvasRef}
        class="w-full h-full object-contain select-none pointer-events-none"
      />
    </div>
  );
}

export default SamHoverOverlay;
