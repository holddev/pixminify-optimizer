import { cn } from "../../../../lib/utils";

interface CompareStatsOverlayProps {
  originalSizeText?: string;
  compressedSizeText?: string;
  savedPercent?: number;
  savedPercentText?: string;
  isIncrease?: boolean;
}

export function CompareStatsOverlay({
  originalSizeText,
  compressedSizeText,
  savedPercent,
  savedPercentText,
  isIncrease: isIncreaseProp,
}: CompareStatsOverlayProps) {
  if (!originalSizeText && !compressedSizeText && savedPercent === undefined && !savedPercentText) {
    return null;
  }

  const origVal = originalSizeText || "-- MB";
  const compVal = compressedSizeText || "-- KB";

  // Clean numeric calculation without regex parsing
  const resolvedIsIncrease = isIncreaseProp !== undefined
    ? isIncreaseProp
    : savedPercent !== undefined
      ? savedPercent > 0
      : savedPercentText
        ? savedPercentText.startsWith("+") || parseFloat(savedPercentText) > 0
        : false;

  const numericSavings = savedPercent !== undefined
    ? Math.abs(savedPercent)
    : savedPercentText
      ? Math.abs(parseFloat(savedPercentText.replace(/[-%]/g, "")) || 0)
      : 0;

  return (
    <div
      class="absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-3 z-20 flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-3 bg-obsidian/85 border border-border-glass backdrop-blur-xl py-1.5 px-2.5 sm:py-1.5 sm:px-3.5 rounded-xl sm:rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.5)] pointer-events-auto select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div class="flex items-center gap-1.5 text-[9px] sm:text-[10px] font-mono">
        <span class="text-editorial/50 hidden sm:inline">{resolvedIsIncrease ? "Aumento:" : "Ahorro:"}</span>
        <span class="text-editorial/90 font-bold">{origVal}</span>
        <span class="text-editorial/50">➔</span>
        <span class={cn("font-bold", resolvedIsIncrease ? "text-destructive" : "text-primary")}>
          {compVal}
        </span>
      </div>
      <span
        class={cn(
          "text-[9px] sm:text-[10px] font-mono font-bold px-1.5 sm:px-2 py-0.5 rounded-full shadow-sm border",
          resolvedIsIncrease
            ? "text-destructive bg-destructive/20 border-destructive/30"
            : "text-primary bg-primary/15 border-primary/30"
        )}
      >
        {resolvedIsIncrease ? "▲ " : "▼ "}
        {numericSavings}%
        <span class="hidden sm:inline">{resolvedIsIncrease ? " más" : " menos"}</span>
      </span>
    </div>
  );
}
