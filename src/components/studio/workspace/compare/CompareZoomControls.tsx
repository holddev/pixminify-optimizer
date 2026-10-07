import { ZoomInIcon, ZoomOutIcon, RefreshCwIcon } from "lucide-preact";

interface CompareZoomControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}

export function CompareZoomControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onReset,
}: CompareZoomControlsProps) {
  return (
    <div
      data-no-brush
      class="absolute bottom-3 left-3 z-20 flex items-center gap-2 bg-obsidian/85 border border-border-glass backdrop-blur-xl px-3 py-1.5 rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.5)] pointer-events-auto cursor-default"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onZoomOut}
        title="Alejar (Zoom Out)"
        class="p-1 rounded-md text-editorial/50 hover:text-primary hover:bg-white/5 transition-all cursor-pointer touch-manipulation"
      >
        <ZoomOutIcon class="size-3.5" />
      </button>

      <span class="text-[10px] font-mono font-bold text-primary min-w-[40px] text-center">
        {Math.round(zoom * 100)}%
      </span>

      <button
        type="button"
        onClick={onZoomIn}
        title="Acercar (Zoom In)"
        class="p-1 rounded-md text-editorial/50 hover:text-primary hover:bg-white/5 transition-all cursor-pointer touch-manipulation"
      >
        <ZoomInIcon class="size-3.5" />
      </button>

      <div class="w-px h-3 bg-white/10" />

      <button
        type="button"
        onClick={onReset}
        title="Restablecer vista"
        class="p-1 rounded-md text-editorial/50 hover:text-primary hover:bg-white/5 transition-all cursor-pointer touch-manipulation"
      >
        <RefreshCwIcon class="size-3.5" />
      </button>
    </div>
  );
}
