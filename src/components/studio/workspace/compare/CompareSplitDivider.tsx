import { CodeIcon } from "lucide-preact";
import { useEffect, useRef } from "preact/hooks";
import { cn } from "../../../../lib/utils";

interface Props {
  isDragging: boolean;
  viewMode?: "split" | "cutout";
  onSliderDragStart?: (e: PointerEvent) => void;
  onSliderDragMove?: (e: PointerEvent) => void;
  onSliderDragEnd?: (e: PointerEvent) => void;
}

export function CompareSplitDivider({
  isDragging,
  viewMode = "split",
  onSliderDragStart,
  onSliderDragMove,
  onSliderDragEnd,
}: Props) {
  const lineRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  // Guards setPointerCapture against double-capture edge cases.
  const activePointerId = useRef<number | null>(null);

  // Direct DOM listeners: dragging the divider must win over tool actions
  // (brush/picker/SAM) even mid-gesture. These are attached to the divider
  // itself, so they fire before the container's React handlers.
  useEffect(() => {
    const line = lineRef.current;
    const handle = handleRef.current;
    const host = ref.current;
    if (!line || !handle || !host) return;

    const down = (e: PointerEvent) => {
      if (viewMode !== "split") return;
      if (activePointerId.current === e.pointerId) return;
      activePointerId.current = e.pointerId;
      if (e.currentTarget instanceof HTMLElement) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      e.preventDefault();
      e.stopPropagation();
      // NOTE: no stopImmediatePropagation — we let the container's
      // gesture handler run too (it captures the pointer and pans).
      onSliderDragStart?.(e);
    };

    const move = (e: PointerEvent) => {
      if (viewMode !== "split") return;
      if (activePointerId.current !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      onSliderDragMove?.(e);
    };

    const up = (e: PointerEvent) => {
      if (activePointerId.current !== e.pointerId) return;
      activePointerId.current = null;
      e.stopPropagation();
      onSliderDragEnd?.(e);
    };

    line.addEventListener("pointerdown", down);
    line.addEventListener("pointermove", move);
    line.addEventListener("pointerup", up);
    line.addEventListener("pointercancel", up);
    handle.addEventListener("pointerdown", down);
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);

    return () => {
      line.removeEventListener("pointerdown", down);
      line.removeEventListener("pointermove", move);
      line.removeEventListener("pointerup", up);
      line.removeEventListener("pointercancel", up);
      handle.removeEventListener("pointerdown", down);
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
    };
  }, [viewMode, onSliderDragStart, onSliderDragMove, onSliderDragEnd]);

  if (viewMode !== "split") return null;

  return (
    <div
      ref={ref}
      class="absolute top-0 bottom-0 bg-editorial z-30 pointer-events-none will-change-[left] -translate-x-1/2 shadow-[0_0_6px_rgba(0,0,0,0.8),0_0_2px_rgba(0,0,0,0.9)]"
      style={{ left: "var(--slider-pos, 50%)", width: "2px" }}
    >
      <div
        ref={lineRef}
        class="slider-drag-line absolute top-0 bottom-0 -left-7 -right-7 cursor-col-resize pointer-events-auto touch-none"
        title="Arrastra para comparar antes y después"
      />
      <div
        ref={handleRef}
        class={cn(
          "slider-drag-handle absolute top-1/2 left-1/2 -translate-y-1/2 -translate-x-1/2 size-9 rounded-full bg-editorial text-obsidian flex items-center justify-center cursor-col-resize pointer-events-auto z-30 group transition-transform duration-150 touch-none shadow-lg",
          isDragging ? "scale-115 ring-2 ring-primary shadow-primary/30" : "hover:scale-110 active:scale-95"
        )}
        title="Arrastra para comparar antes y después"
      >
        <CodeIcon class="size-4 text-obsidian stroke-[2.2]" />
      </div>
    </div>
  );
}

export default CompareSplitDivider;
