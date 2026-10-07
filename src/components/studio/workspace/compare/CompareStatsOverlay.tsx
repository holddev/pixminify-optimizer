import { formatBytes } from "../../../../utils/format";
import { cn } from "../../../../lib/utils";

interface CompareStatsOverlayProps {
  originalSize?: number | string;
  compressedSize?: number | string;
  originalSizeText?: string;
  compressedSizeText?: string;
  originalBytes?: number;
  compressedBytes?: number;
  savedPercent?: number;
  savedPercentText?: string;
  isIncrease?: boolean;
}

export function CompareStatsOverlay({
  originalSize,
  compressedSize,
  originalSizeText,
  compressedSizeText,
  originalBytes,
  compressedBytes,
  savedPercent,
  savedPercentText,
  isIncrease: isIncreaseProp,
}: CompareStatsOverlayProps) {
  // Resolve numeric bytes if provided
  const rawOriginal = originalBytes ?? (typeof originalSize === "number" ? originalSize : undefined);
  const rawCompressed = compressedBytes ?? (typeof compressedSize === "number" ? compressedSize : undefined);

  // Format using standard formatBytes utility when numeric, otherwise fallback to text
  const origVal = rawOriginal !== undefined
    ? formatBytes(rawOriginal)
    : (typeof originalSize === "string" ? originalSize : originalSizeText) || "";

  const compVal = rawCompressed !== undefined
    ? formatBytes(rawCompressed)
    : (typeof compressedSize === "string" ? compressedSize : compressedSizeText) || "";

  // Calculate percentage if not provided but raw bytes exist
  let resolvedPercent = savedPercent;
  if (resolvedPercent === undefined && rawOriginal !== undefined && rawCompressed !== undefined && rawOriginal > 0) {
    resolvedPercent = Math.round(((rawCompressed - rawOriginal) / rawOriginal) * 100);
  }

  if (!origVal && !compVal && resolvedPercent === undefined && !savedPercentText) {
    return null;
  }

  const resolvedIsIncrease = isIncreaseProp !== undefined
    ? isIncreaseProp
    : resolvedPercent !== undefined
      ? resolvedPercent > 0
      : savedPercentText
        ? savedPercentText.startsWith("+") || parseFloat(savedPercentText) > 0
        : false;

  const numericSavings = resolvedPercent !== undefined
    ? Math.abs(resolvedPercent)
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
        <span class="text-editorial/90 font-bold">{origVal || "-- MB"}</span>
        <span class="text-editorial/50">➔</span>
        <span class={cn("font-bold", resolvedIsIncrease ? "text-destructive" : "text-primary")}>
          {compVal || "-- KB"}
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

export default CompareStatsOverlay;
