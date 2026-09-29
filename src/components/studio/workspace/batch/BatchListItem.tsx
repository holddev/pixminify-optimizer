import { memo } from "preact/compat";
import {
  getItemResultSignal,
  getItemStatusSignal,
} from "../../../../lib/stores/index";
import type { UploadedImage, OutputFormat, BatchRenameSettings } from "../../../../types";
import { generateBatchFilename } from "../../../../utils/naming";
import { formatBytes, cn } from "../../../../lib/utils";
import {
  Loader2Icon,
  AlertCircleIcon,
  XIcon,
  TrendingDownIcon,
  TrendingUpIcon,
} from "lucide-preact";
import Button from "../../../ui/Button";

interface BatchListItemProps {
  image: UploadedImage;
  targetFormat: OutputFormat;
  renameSettings: BatchRenameSettings;
  columns?: 1 | 2;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

export const BatchListItem = memo(function BatchListItem({
  image,
  targetFormat,
  renameSettings,
  columns = 1,
  isSelected,
  onSelect,
  onRemove,
}: BatchListItemProps) {
  const status = getItemStatusSignal(image.id).value;
  const processedResult = getItemResultSignal(image.id).value ?? undefined;

  // If already processed, show the actual converted result format; otherwise the target/original format
  const effectiveFormat: OutputFormat = processedResult?.format || targetFormat;
  const displayFormat = processedResult
    ? (processedResult.format === "oxipng" ? "png" : processedResult.format)
    : (targetFormat === "original"
      ? (image.name.split(".").pop()?.toLowerCase() || "webp")
      : (targetFormat === "oxipng" ? "png" : targetFormat));

  const targetFilename = generateBatchFilename(
    image.name,
    effectiveFormat,
    renameSettings
  );

  const savedPercent = processedResult?.savedPercent ?? 0;

  const handleRemoveClick = (e: MouseEvent) => {
    e.stopPropagation();
    onRemove(image.id);
  };

  return (
    <div
      onClick={() => onSelect(image.id)}
      style={{ contain: "layout style" }}
      class={cn(
        "group relative flex items-center justify-between gap-3 px-1 py-1 rounded-[14px_4px_14px_4px] border transition-colors duration-150 cursor-pointer select-none bg-card/50 hover:bg-card/90 h-full min-w-0",
        isSelected
          ? "border-editorial/20 bg-card/90 shadow-sm ring-1 ring-white/10"
          : "border-editorial/10 hover:border-editorial/20 hover:bg-card/90",
        status === "processing" && "border-editorial/30 bg-card/70"
      )}
    >
      {/* Left: Thumbnail + Filenames */}
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        {/* Thumbnail */}
        <div class="size-9.5 rounded-[13px_5px_13px_5px] bg-obsidian shrink-0 overflow-hidden border border-white/10 relative shadow-inner">
          <img
            src={image.thumbnailUrl || image.previewUrl}
            alt={image.name}
            class={cn(
              "w-full h-full object-cover transition-[transform,opacity] duration-300 group-hover:scale-105",
              status === "waiting" && "opacity-70",
              status === "processing" && "opacity-70",
              status === "done" && "opacity-90",
              status === "error" && "opacity-70"
            )}
            loading="lazy"
            decoding="async"
          />

          <div class={cn("absolute inset-0 flex items-center justify-center",
            status === "error" || status === "processing" && "backdrop-blur-[0.5px] bg-black/40",
            status === "waiting" && "backdrop-blur-[0.5px]"
          )}>
            {status === "error" && <AlertCircleIcon class="size-4 text-destructive stroke-2.5" />}
            {status === "processing" && <Loader2Icon class="size-4 text-primary animate-spin stroke-2.5" />}
          </div>

        </div>

        {/* Format details */}
        <div class="flex flex-col justify-center min-w-0 flex-1 gap-0.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <span
              class="font-mono text-xs text-editorial/90 font-medium truncate group-hover:text-text-primary transition-colors"
              title={targetFilename}
            >
              {targetFilename}
            </span>
            <span
              class={cn(
                "text-[9px] font-mono font-bold tracking-wider px-1.5 py-0.5 rounded-[6px_6px_6px_2px] uppercase shrink-0 transition-colors",
                status === "done"
                  ? "bg-primary/20 text-primary"
                  : "bg-white/5 text-editorial/50"
              )}
            >
              {displayFormat}
            </span>
          </div>

          <div
            class="text-[10px] font-mono text-editorial/40 truncate tracking-tight"
            title={image.name}
          >
            {image.name}
          </div>
        </div>
      </div>

      {/* Right: Metrics + Delete */}
      <div class="flex items-center gap-2.5 shrink-0 font-mono text-xs tabular-nums">
        {/* Metrics */}
        {status === "done" && processedResult ? (
          <div class="flex items-center gap-2">
            {/* Antes tachado y después */}
            <span class="relative text-editorial/40 text-[11px] tabular-nums">
              {formatBytes(image.size)}
              <span class="h-px absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[110%] -rotate-8 bg-editorial/40"></span>
            </span>

            <span class="text-editorial/90 font-semibold text-xs tabular-nums">
              {formatBytes(processedResult.compressedSize)}
            </span>

            {/* Solo ocultar el porcentaje cuando son 2 columnas */}
            {columns === 1 && (
              <span
                class={cn(
                  "text-[10px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 tabular-nums tracking-tight",
                  savedPercent < 0
                    ? "bg-primary/15 text-primary"
                    : savedPercent > 0
                      ? "bg-destructive/15 text-destructive"
                      : "bg-white/5 text-editorial/50"
                )}
              >
                {savedPercent < 0 ? (
                  <TrendingDownIcon class="size-2.5 shrink-0" />
                ) : (
                  <TrendingUpIcon class="size-2.5 shrink-0" />
                )}
                {savedPercent < 0
                  ? `-${Math.abs(Math.round(savedPercent))}%`
                  : savedPercent > 0
                    ? `+${Math.round(savedPercent)}%`
                    : "0%"}
              </span>
            )}
          </div>
        ) : (
          <span class="text-editorial/50 text-[11px] tabular-nums">
            {formatBytes(image.size)}
          </span>
        )}

        {/* Delete button */}
        <Button
          class="size-6 p-0 flex items-center justify-center opacity-60 group-hover:opacity-100 transition-opacity cursor-pointer"
          color="destructive"
          variant="ghost"
          shape="pill"
          type="button"
          title="Quitar imagen"
          onClick={handleRemoveClick}
        >
          <XIcon class="size-3.5" />
        </Button>
      </div>
    </div>
  );
});

export default BatchListItem;
