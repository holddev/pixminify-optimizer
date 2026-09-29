import { formatBytes, cn } from "../../../../lib/utils";
import {
  Loader2Icon,
  LayersIcon,
  ClockIcon,
  BellIcon,
  BellOffIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  Rows2Icon,
  Columns2Icon,
} from "lucide-preact";
import { batchListColumns, toggleBatchListColumns } from "../../../../lib/stores/batchSettingsStore";
import Button from "../../../ui/Button";

interface BatchProgressHeaderProps {
  total: number;
  processedCount: number;
  allImagesOriginalSize: number;
  totalProcessedOriginalSize: number;
  totalProcessedCompressedSize: number;
  totalPercentChange: number;
  isProcessing: boolean;
  hasProcessedFiles: boolean;
  etaText: string | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export function BatchProgressHeader({
  total,
  processedCount,
  allImagesOriginalSize,
  totalProcessedOriginalSize,
  totalProcessedCompressedSize,
  totalPercentChange,
  isProcessing,
  hasProcessedFiles,
  etaText,
  soundEnabled,
  onToggleSound,
}: BatchProgressHeaderProps) {
  if (total === 0) return null;

  const columns = batchListColumns.value;
  const percentComplete = Math.round((processedCount / total) * 100);

  return (
    <div class="px-3.5 py-2.5 rounded-lg bg-card border border-white/10 shadow-sm space-y-2 shrink-0">
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Count, Original Total Size & Parallel badge */}
        <div class="flex items-center gap-2 min-w-0">
          <LayersIcon class="size-3.5 text-primary shrink-0" />
          <span class="text-xs font-mono text-editorial truncate">
            <span class="text-primary font-bold">{processedCount}</span> /{" "}
            {total} Imágenes
          </span>

          {/* Total Original Size */}
          <span class="text-[11px] font-mono text-editorial/50 hidden sm:inline">
            ({formatBytes(allImagesOriginalSize)})
          </span>

          {/* Active Workers Badge */}
          {isProcessing && (
            <span class="text-[11px] font-mono text-primary animate-pulse hidden md:flex items-center gap-1 shrink-0 ml-1 px-2 py-0.5 rounded-full bg-primary/15 border border-primary/30 shadow-sm">
              <Loader2Icon class="size-3 animate-spin text-primary" />
              <span>Optimizando...</span>
            </span>
          )}
        </div>

        {/* Right: ETA, Savings & Bell Sound Toggle */}
        <div class="flex items-center gap-2.5 shrink-0">
          {/* Estimated Time Remaining */}
          {isProcessing && etaText && (
            <div class="flex items-center gap-1 text-[11px] font-mono text-warning bg-warning/15 border border-warning/20 px-2 py-0.5 rounded-md">
              <ClockIcon class="size-3 animate-pulse" />
              <span>{etaText}</span>
            </div>
          )}

          {/* Savings & Result Comparison */}
          {hasProcessedFiles && totalProcessedOriginalSize > 0 && (
            <div class="flex items-center gap-1.5 text-xs font-mono bg-obsidian/60 px-2.5 py-0.5 rounded-lg border border-white/10 shadow-sm">

              <span class="text-editorial text-xs font-semibold">
                {formatBytes(totalProcessedCompressedSize)}
              </span>
              <span
                class={cn(
                  "font-bold text-xs flex items-center gap-0.5 ml-1",
                  totalPercentChange < 0
                    ? "text-primary"
                    : totalPercentChange > 0
                      ? "text-destructive"
                      : "text-editorial/50"
                )}
              >
                {totalPercentChange < 0 ? (
                  <TrendingDownIcon class="size-3" />
                ) : (
                  <TrendingUpIcon class="size-3" />
                )}
                {totalPercentChange < 0
                  ? `-${Math.abs(Math.round(totalPercentChange))}%`
                  : totalPercentChange > 0
                    ? `+${Math.round(totalPercentChange)}%`
                    : "0%"}
              </span>
            </div>
          )}

          {/* Completion Percentage */}
          {percentComplete !== 100 && (
            <span class="text-[11px] font-mono text-editorial font-bold">
              {percentComplete}%
            </span>
          )}

          {/* Columns Toggle Button (1 columna vs 2 columnas) - visible only on md: and up */}
          <Button
            variant="soft"
            color="neutral"
            type="button"
            onClick={toggleBatchListColumns}
            title={
              columns === 1
                ? "Vista de 1 columna — Clic para mostrar en 2 columnas"
                : "Vista de 2 columnas — Clic para mostrar en 1 columna"
            }
            class="hidden md:flex"
          >
            {columns === 1 ? (
              <Rows2Icon class="size-3.5" />
            ) : (
              <Columns2Icon class="size-3.5" />
            )}
            <span class="text-[10px] font-mono font-medium">
              {columns === 1 ? "1 col" : "2 cols"}
            </span>
          </Button>


          {/* Bell Sound Notification Toggle Button */}
          <Button
            type="button"
            class="p-1.5 rounded-md"
            variant="soft"
            color={soundEnabled ? "primary" : "neutral"}
            onClick={onToggleSound}
            title={
              soundEnabled
                ? "Aviso activado (Clic para silenciar)"
                : "Aviso silenciado (Clic para activar)"
            }
          >
            {soundEnabled ? (
              <BellIcon class="size-3.5 fill-current" />
            ) : (
              <BellOffIcon class="size-3.5 fill-current" />
            )}
          </Button>

        </div>
      </div>

      {/* Ultra-slim subtle progress line */}
      <div class="w-full h-0.75 bg-white/[0.06] rounded-full overflow-hidden">
        <div
          class="h-full bg-linear-to-r from-primary via-primary/90 to-primary/80 rounded-full transition-all duration-300 ease-out"
          style={{ width: `${percentComplete}%` }}
        />
      </div>
    </div>
  );
}
