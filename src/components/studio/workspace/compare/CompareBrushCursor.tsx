import type { Ref } from "preact";
import { cn } from "../../../../lib/utils";
import type { CompareActiveTool } from "../../../../hooks/useCompareCanvasTools";

interface Props {
  cursorRef: Ref<HTMLDivElement>;
  activeTool: CompareActiveTool;
  brushRadius: number;
}

export function CompareBrushCursor({ cursorRef, activeTool, brushRadius }: Props) {
  if (activeTool !== "erase" && activeTool !== "restore") {
    return null;
  }

  const isErase = activeTool === "erase";

  return (
    <div
      ref={cursorRef}
      class={cn(
        "pointer-events-none absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 z-20 will-change-transform hidden",
        isErase
          ? "border-rose-400 bg-rose-500/20 shadow-[0_0_8px_rgba(244,63,94,0.4)]"
          : "border-cyan-300 bg-cyan-400/20 shadow-[0_0_8px_rgba(34,211,238,0.4)]"
      )}
      style={{
        width: `${brushRadius * 2}px`,
        height: `${brushRadius * 2}px`,
      }}
    />
  );
}

export default CompareBrushCursor;
