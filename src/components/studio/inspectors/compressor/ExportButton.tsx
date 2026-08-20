import { Loader2Icon, ImageDownIcon } from "lucide-preact";
import { cn } from "../../../../lib/utils";
import type { OutputFormat } from "../../../../types";

interface Props {
  format: OutputFormat;
  isCompressing: boolean;
  hasSelectedImage: boolean;
  onDownload: () => void;
}

export function ExportButton({
  format,
  isCompressing,
  hasSelectedImage,
  onDownload,
}: Props) {
  const isDisabled = isCompressing || !hasSelectedImage;

  return (
    <div class="shrink-0 pt-3 border-t border-white/5 bg-[#08120C]/80 backdrop-blur-md">
      <button
        type="button"
        disabled={isDisabled}
        onClick={onDownload}
        class={cn(
          "w-full py-3 px-4 rounded-xl font-mono text-xs font-semibold tracking-wide transition-all duration-300",
          "flex items-center justify-center gap-2.5 cursor-pointer select-none relative overflow-hidden group/btn",
          // Variant Neutral (Formato Original)
          format === "original" && [
            "bg-slate-900/80 border border-white/10 text-slate-300",
            "hover:bg-slate-800 hover:border-white/20 hover:text-white hover:shadow-[0_4px_20px_rgba(0,0,0,0.4)]",
            "active:scale-[0.98]",
          ],
          // Variant Accent (Formatos con Compresión)
          format !== "original" && [
            "bg-linear-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950 font-bold",
            "border border-emerald-300/50 shadow-[0_0_20px_rgba(16,185,129,0.25)]",
            "hover:shadow-[0_0_30px_rgba(45,212,191,0.45)] hover:border-emerald-200 hover:scale-[1.01]",
            "active:scale-[0.98]",
          ],
          // Disabled State
          isDisabled && "opacity-40 cursor-not-allowed pointer-events-none grayscale"
        )}
      >
        {/* Subtle Glow Overlay */}
        {format !== "original" && (
          <div class="absolute inset-0 bg-linear-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000 ease-out pointer-events-none" />
        )}

        {/* Icon & Label Handling */}
        {isCompressing ? (
          <>
            <Loader2Icon class="size-4 animate-spin text-current" />
            <span>Procesando imagen...</span>
          </>
        ) : (
          <>
            <ImageDownIcon class="size-4 transition-transform group-hover/btn:-translate-y-0.5 group-hover/btn:scale-110 duration-200" />
            <span>
              {format === "original"
                ? "Descargar Original"
                : `Descargar en ${format.toUpperCase()}`}
            </span>
          </>
        )}
      </button>
    </div>
  );
}
