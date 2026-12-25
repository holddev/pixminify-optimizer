import { useCallback } from "preact/hooks";
import {
  Loader2Icon,
  BellIcon,
  BellOffIcon,
  Rows2Icon,
  Columns2Icon,
} from "lucide-preact";
import { uploadedImages } from "../../../../lib/stores/uploadedImagesStore";
import {
  batchProcessedFiles,
  batchSoundEnabled,
  batchListColumns,
  toggleBatchListColumns,
} from "../../../../lib/stores/index";
import { useImageStats } from "../../../../hooks/useImageStats";
import { useBatchProgress } from "../../../../hooks/useBatchProgress";
import { formatBytes, cn } from "../../../../lib/utils";
import { toast } from "../../../../lib/toastStore";

/**
 * Integrated, borderless top header strip for the Batch queue panel.
 * Isolates progress/stats signal subscriptions so progress ticks never
 * re-render the virtualized list below.
 */
export function BatchProgressHeader() {
  const images = uploadedImages.value;
  const processedFiles = batchProcessedFiles.value;
  const soundEnabled = batchSoundEnabled.value;
  const columns = batchListColumns.value;

  const total = images.length;

  const {
    allImagesOriginalSize,
    totalProcessedOriginalSize,
    totalProcessedCompressedSize,
    totalPercentChange,
  } = useImageStats(images, processedFiles);

  const { processedCount, isProcessing, etaText } = useBatchProgress(total);

  const handleToggleSound = useCallback(() => {
    const next = !batchSoundEnabled.value;
    batchSoundEnabled.value = next;
    toast.info(
      next ? "Aviso activado al finalizar el lote" : "Aviso desactivado"
    );
  }, []);

  if (total === 0) return null;

  const percentComplete = Math.round((processedCount / total) * 100);
  const hasSavings =
    processedFiles.length > 0 && totalProcessedOriginalSize > 0;

  return (
    <div class="relative px-3.5 py-2.5 border-b border-white/[0.06] bg-card/55 shrink-0 select-none">
      <div class="flex items-center justify-between gap-3">
        {/* Left: Clean progress & weight readout */}
        <div class="flex items-center gap-2 min-w-0 font-mono text-xs tabular-nums">
          {isProcessing && (
            <Loader2Icon class="size-3.5 animate-spin text-primary shrink-0" />
          )}

          <span class="text-editorial/90 font-semibold shrink-0">
            <span class={processedCount > 0 ? "text-primary" : "text-editorial"}>
              {processedCount}
            </span>
            <span class="text-editorial/40"> / {total}</span>
          </span>

          <span class="text-editorial/25 hidden sm:inline">·</span>

          <span class="text-[11px] text-editorial/50 truncate hidden sm:inline">
            {formatBytes(allImagesOriginalSize)}
            {hasSavings && (
              <>
                <span class="text-editorial/30 mx-1.5">→</span>
                <span class="text-editorial/90 font-semibold">
                  {formatBytes(totalProcessedCompressedSize)}
                </span>
              </>
            )}
          </span>

          {hasSavings && (
            <span
              class={cn(
                "text-[11px] font-semibold shrink-0",
                totalPercentChange < 0
                  ? "text-primary"
                  : totalPercentChange > 0
                    ? "text-destructive"
                    : "text-editorial/50"
              )}
            >
              {totalPercentChange < 0
                ? `-${Math.abs(Math.round(totalPercentChange))}%`
                : totalPercentChange > 0
                  ? `+${Math.round(totalPercentChange)}%`
                  : "0%"}
            </span>
          )}

          {isProcessing && etaText && (
            <span class="text-[11px] text-editorial/45 shrink-0 hidden md:inline">
              · {etaText}
            </span>
          )}
        </div>

        {/* Right: Minimal borderless controls */}
        <div class="flex items-center gap-1 shrink-0">
          {isProcessing && (
            <span class="text-[11px] font-mono text-primary font-semibold tabular-nums mr-1.5">
              {percentComplete}%
            </span>
          )}

          <button
            type="button"
            onClick={toggleBatchListColumns}
            title={
              columns === 1
                ? "Cambiar a 2 columnas"
                : "Cambiar a 1 columna"
            }
            class="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-mono text-editorial/55 hover:text-editorial hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            {columns === 1 ? (
              <Rows2Icon class="size-3.5" />
            ) : (
              <Columns2Icon class="size-3.5" />
            )}
            <span>{columns === 1 ? "1 col" : "2 cols"}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            title={
              soundEnabled
                ? "Aviso sonoro activado (clic para silenciar)"
                : "Aviso sonoro silenciado (clic para activar)"
            }
            aria-label="Alternar aviso sonoro"
            class={cn(
              "size-7 rounded-md flex items-center justify-center transition-colors cursor-pointer",
              soundEnabled
                ? "text-primary bg-primary/10 hover:bg-primary/15"
                : "text-editorial/45 hover:text-editorial hover:bg-white/[0.06]"
            )}
          >
            {soundEnabled ? (
              <BellIcon class="size-3.5" />
            ) : (
              <BellOffIcon class="size-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Hairline progress bar integrated directly into the bottom divider */}
      {percentComplete > 0 && (
        <div
          class="absolute bottom-0 left-0 h-[2px] bg-primary transition-[width] duration-300 ease-out"
          style={{ width: `${percentComplete}%` }}
        />
      )}
    </div>
  );
}
