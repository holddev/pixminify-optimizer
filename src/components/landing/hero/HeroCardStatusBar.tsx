import { Trash2 } from "lucide-preact";
import {
  hasImages,
  imageCount,
  totalSize,
  clearAllImages,
} from "../../../lib/stores/uploadedImagesStore";
import { toast } from "../../../lib/toastStore";
import { cn, formatBytes } from "../../../lib/utils";
import { Button } from "../../ui/Button";

/**
 * Isolated queue status pill + Clear button in HeroUploadCard header.
 */
export function HeroCardStatusBar() {
  const hasAny = hasImages.value;
  const count = imageCount.value;
  const bytes = totalSize.value;

  const handleClear = () => {
    if (count > 0) {
      clearAllImages();
      toast.info("Cola de imágenes limpiada.");
    }
  };

  return (
    <div class="flex items-center gap-1.5 sm:gap-2 pr-36 sm:pr-52 mb-2.5 sm:mb-3.5 h-8 sm:h-9">
      <span class="min-w-0 inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-obsidian text-editorial text-[10px] sm:text-[11px] font-mono font-semibold tracking-tight shadow-xs">
        <span
          class={cn(
            "size-1.5 rounded-full shrink-0",
            hasAny ? "bg-primary animate-pulse" : "bg-editorial/50"
          )}
        />
        <span class="truncate">
          {hasAny ? (
            <>
              <span class="sm:hidden">{`${count} · ${formatBytes(bytes)}`}</span>
              <span class="hidden sm:inline">
                {`${count} ${count === 1 ? "imagen" : "imágenes"} · ${formatBytes(bytes)}`}
              </span>
            </>
          ) : (
            <>
              <span class="sm:hidden">Local · Sin límites</span>
              <span class="hidden sm:inline">Carga local · Sin límites</span>
            </>
          )}
        </span>
      </span>

      {hasAny && (
        <Button
          variant="solid"
          color="destructive"
          shape="pill"
          onClick={handleClear}
          title="Limpiar cola"
          class="shrink-0 px-2 sm:px-2.5 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-mono shadow-none"
        >
          <Trash2 class="size-3" />
          <span class="hidden sm:inline">Limpiar</span>
        </Button>
      )}
    </div>
  );
}
