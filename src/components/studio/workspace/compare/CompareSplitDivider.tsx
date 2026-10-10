
import { CodeIcon } from "lucide-preact";
import { cn } from "../../../../lib/utils";

interface Props {
  isDragging: boolean;
  viewMode?: "split" | "cutout";
}

export function CompareSplitDivider({ isDragging, viewMode = "split" }: Props) {
  if (viewMode === "cutout") return null;

  return (
    <div
      class="absolute top-0 bottom-0 bg-editorial z-30 pointer-events-none will-change-[left] -translate-x-1/2 shadow-[0_0_6px_rgba(0,0,0,0.8),0_0_2px_rgba(0,0,0,0.9)]"
      style={{ left: "var(--slider-pos, 50%)", width: "2px" }}
    >
      <div
        class="slider-drag-line absolute top-0 bottom-0 -left-7 -right-7 cursor-col-resize pointer-events-auto touch-none"
        title="Arrastra para comparar antes y después"
      />
      <div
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
