import {
  resolveCompressionStats,
  type CompressionStatsInput,
} from "../../../../utils/format";
import { cn } from "../../../../lib/utils";

type CompareStatsOverlayProps = CompressionStatsInput;

export function CompareStatsOverlay(props: CompareStatsOverlayProps) {
  const {
    hasData,
    originalText,
    compressedText,
    isIncrease,
    savingsPercent,
  } = resolveCompressionStats(props);

  if (!hasData) return null;

  const savingsLabel = Number.isInteger(savingsPercent)
    ? String(savingsPercent)
    : savingsPercent.toFixed(1);

  return (
    <div
      class="absolute bottom-2 right-2 sm:bottom-2.5 sm:right-2.5 z-20 flex flex-row items-center gap-1.5 sm:gap-2.5 whitespace-nowrap bg-obsidian/85 border border-border-glass backdrop-blur-xl py-1 px-2 sm:py-1.5 sm:px-3 rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.5)] pointer-events-auto select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div class="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-[10px] font-mono">
        <span class="text-editorial/50 hidden sm:inline">
          {isIncrease ? "Aumento:" : "Ahorro:"}
        </span>
        <span class="text-editorial/90 font-bold">{originalText || "-- MB"}</span>
        <span class="text-editorial/50">➔</span>
        <span
          class={cn(
            "font-bold",
            isIncrease ? "text-destructive" : "text-primary"
          )}
        >
          {compressedText || "-- KB"}
        </span>
      </div>
      <span
        class={cn(
          "text-[9px] sm:text-[10px] font-mono font-bold px-1.5 sm:px-2 py-0.5 rounded-full shadow-sm border",
          isIncrease
            ? "text-destructive bg-destructive/20 border-destructive/30"
            : "text-primary bg-primary/15 border-primary/30"
        )}
      >
        {isIncrease ? "▲ " : "▼ "}
        {savingsLabel}%
        <span class="hidden sm:inline">{isIncrease ? " más" : " menos"}</span>
      </span>
    </div>
  );
}

export default CompareStatsOverlay;
