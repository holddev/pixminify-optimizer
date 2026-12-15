import { cn } from "../../lib/utils";
import { isDraggingFiles } from "../../hooks/useGlobalDropzone";

interface DragDimOverlayProps {
  class?: string;
}

/**
 * Dims and blurs the region it belongs to while image files are dragged.
 *
 * It must be placed inside a `relative` container. Using per-region overlays
 * (instead of one fixed overlay) guarantees that areas outside the container,
 * like the `BatchStrip`, are never blurred.
 */
export function DragDimOverlay({ class: className }: DragDimOverlayProps) {
  return (
    <div
      aria-hidden="true"
      class={cn(
        "absolute inset-0 z-50 pointer-events-none transition-opacity duration-200",
        isDraggingFiles.value
          ? "opacity-100 bg-obsidian/40 backdrop-blur-sm"
          : "opacity-0",
        className
      )}
    />
  );
}

export default DragDimOverlay;
