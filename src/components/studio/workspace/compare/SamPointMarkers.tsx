import { cn } from "../../../../lib/utils";
import type { SamPoint } from "../../../../lib/stores/bgRemovalStore";

interface Props {
  points: SamPoint[];
  originalWidth?: number;
  originalHeight?: number;
  containerWidth: number;
  containerHeight: number;
}

/**
 * Subtle markers for SlimSAM point prompts.
 *
 * It lives inside the same CSS-transformed layer as the image, so it inherits
 * zoom/pan for free. Positions are computed from the `object-contain` letterbox
 * box of the untransformed container.
 */
export function SamPointMarkers({
  points,
  originalWidth = 0,
  originalHeight = 0,
  containerWidth,
  containerHeight,
}: Props) {
  if (
    points.length === 0 ||
    !originalWidth ||
    !originalHeight ||
    !containerWidth ||
    !containerHeight
  ) {
    return null;
  }

  const containerAspect = containerWidth / containerHeight;
  const imageAspect = originalWidth / originalHeight;

  let displayWidth: number;
  let displayHeight: number;
  let offsetX: number;
  let offsetY: number;

  if (imageAspect > containerAspect) {
    // Wider than the container → bars at the top and bottom.
    displayWidth = containerWidth;
    displayHeight = containerWidth / imageAspect;
    offsetX = 0;
    offsetY = (containerHeight - displayHeight) / 2;
  } else {
    // Taller than the container → bars at the left and right.
    displayHeight = containerHeight;
    displayWidth = containerHeight * imageAspect;
    offsetX = (containerWidth - displayWidth) / 2;
    offsetY = 0;
  }

  return (
    <div class="absolute inset-0 pointer-events-none" data-sam-markers>
      {points.map((point) => {
        const isAdd = point.action === "add";
        const left = offsetX + (point.x / originalWidth) * displayWidth;
        const top = offsetY + (point.y / originalHeight) * displayHeight;

        return (
          <span
            key={point.id}
            class="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${left}px`, top: `${top}px` }}
          >
            <span
              class={cn(
                "flex items-center justify-center size-[15px] rounded-full border text-[10px] font-bold leading-none backdrop-blur-[2px] shadow-[0_1px_4px_rgba(0,0,0,0.35)]",
                isAdd
                  ? "border-primary/80 bg-primary/25 text-primary"
                  : "border-destructive/80 bg-destructive/25 text-destructive"
              )}
            >
              {isAdd ? "+" : "−"}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export default SamPointMarkers;
