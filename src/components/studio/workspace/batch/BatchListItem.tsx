import {
  getItemResultSignal,
  getItemStatusSignal,
} from "../../../../lib/stores/index";
import type {
  UploadedImage,
  OutputFormat,
  BatchRenameSettings,
} from "../../../../types";
import { generateBatchFilename } from "../../../../utils/naming";
import { formatBytes, cn } from "../../../../lib/utils";
import { Loader2Icon, AlertCircleIcon, XIcon } from "lucide-preact";

interface BatchListItemProps {
  image: UploadedImage;
  targetFormat: OutputFormat;
  renameSettings: BatchRenameSettings;
  columns?: 1 | 2;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

export function BatchListItem({
  image,
  targetFormat,
  renameSettings,
  columns = 1,
  onSelect,
  onRemove,
}: BatchListItemProps) {
  const status = getItemStatusSignal(image.id).value;
  const processedResult = getItemResultSignal(image.id).value ?? undefined;

  const effectiveFormat: OutputFormat = processedResult?.format || targetFormat;
  const displayFormat = processedResult
    ? processedResult.format === "oxipng"
      ? "png"
      : processedResult.format
    : targetFormat === "original"
      ? image.name.split(".").pop()?.toLowerCase() || "webp"
      : targetFormat === "oxipng"
        ? "png"
        : targetFormat;

  const targetFilename = generateBatchFilename(
    image.name,
    effectiveFormat,
    renameSettings
  );
  const savedPercent = processedResult?.savedPercent ?? 0;
  const displayWidth =
    status === "done" && processedResult?.outputWidth
      ? processedResult.outputWidth
      : image.naturalWidth;
  const displayHeight =
    status === "done" && processedResult?.outputHeight
      ? processedResult.outputHeight
      : image.naturalHeight;
  const hasDimensions = Boolean(displayWidth && displayHeight);

  const handleRemoveClick = (e: MouseEvent) => {
    e.stopPropagation();
    onRemove(image.id);
  };

  return (
    <div
      onClick={() => onSelect(image.id)}
      style={{ contain: "layout style" }}
      class="group relative flex items-center justify-between gap-4 px-3.5 h-full min-w-0 cursor-pointer select-none border-b border-white/[0.05]"
    >
      {/* Left: Thumbnail + Two-Line Filename & Metadata */}
      <div class="flex items-center gap-3.5 min-w-0 flex-1">
        <div class="size-9 rounded-md bg-obsidian shrink-0 overflow-hidden relative">
          <img
            src={image.thumbnailUrl || image.previewUrl}
            alt={image.name}
            class={cn(
              "w-full h-full object-cover",
              status === "processing" || status === "error"
                ? "opacity-45"
                : "opacity-90"
            )}
            loading="lazy"
            decoding="async"
          />

          {(status === "processing" || status === "error") && (
            <div class="absolute inset-0 flex items-center justify-center bg-black/40">
              {status === "error" ? (
                <AlertCircleIcon class="size-3.5 text-destructive stroke-[2.2]" />
              ) : (
                <Loader2Icon class="size-3.5 text-primary animate-spin stroke-[2.2]" />
              )}
            </div>
          )}
        </div>

        {/* Line 1: Full-width Filename | Line 2: Format · Dimensions */}
        <div class="flex flex-col justify-center min-w-0 flex-1 gap-0.5">
          <span
            class="font-mono text-xs font-medium text-editorial/80 truncate leading-tight"
            title={targetFilename}
          >
            {targetFilename}
          </span>

          <div class="flex items-center gap-1.5 text-[10px] font-mono text-editorial/40 truncate leading-tight">
            <span class="uppercase text-editorial/45 group-hover:text-primary transition-colors duration-150 shrink-0">
              {displayFormat}
            </span>
            {hasDimensions && (
              <>
                <span class="text-editorial/25">·</span>
                <span class="tabular-nums">
                  {displayWidth} × {displayHeight}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: Calm Tabular Size / Savings + Subtle Delete */}
      <div class="flex items-center gap-3 shrink-0 font-mono tabular-nums">
        {status === "done" && processedResult ? (
          <div class="flex items-baseline gap-2">
            {columns === 1 && (
              <span class="hidden sm:inline text-[11px] text-editorial/30 line-through">
                {formatBytes(image.size)}
              </span>
            )}
            <span class="text-xs font-medium text-editorial/80">
              {formatBytes(processedResult.compressedSize)}
            </span>
            <span
              class={cn(
                "text-[11px] font-medium min-w-[34px] text-right transition-colors duration-150",
                savedPercent < 0
                  ? "text-editorial/45 group-hover:text-primary"
                  : savedPercent > 0
                    ? "text-editorial/45 group-hover:text-destructive"
                    : "text-editorial/40"
              )}
            >
              {savedPercent < 0
                ? `-${Math.abs(Math.round(savedPercent))}%`
                : savedPercent > 0
                  ? `+${Math.round(savedPercent)}%`
                  : "0%"}
            </span>
          </div>
        ) : (
          <span class="text-xs text-editorial/45">
            {formatBytes(image.size)}
          </span>
        )}

        <button
          type="button"
          onClick={handleRemoveClick}
          title="Quitar imagen"
          aria-label={`Quitar ${image.name}`}
          class="size-6 rounded-md flex items-center justify-center text-editorial/40 hover:text-destructive transition-colors cursor-pointer"
        >
          <XIcon class="size-3.5" />
        </button>
      </div>
    </div>
  );
}

export default BatchListItem;
