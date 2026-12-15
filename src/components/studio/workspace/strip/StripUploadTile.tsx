import { CloudUploadIcon, ImagePlusIcon } from "lucide-preact";
import { cn } from "../../../../lib/utils";

interface StripUploadTileProps {
  onClick: () => void;
  isDragging?: boolean;
  class?: string;
}

/**
 * First tile of the strip: opens the file picker on click and switches to a
 * cloud icon while image files are being dragged anywhere over the app.
 */
export function StripUploadTile({
  onClick,
  isDragging = false,
  class: className,
}: StripUploadTileProps) {
  const label = isDragging
    ? "Suelta las imágenes para cargarlas"
    : "Cargar imágenes";

  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      class={cn(
        "size-11 sm:size-12.5 shrink-0 rounded-lg flex items-center justify-center border border-dashed transition-all duration-200 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
        isDragging
          ? "border-primary bg-primary/20 text-primary shadow-[0_0_24px_rgba(61,187,136,0.25)]"
          : "border-white/15 bg-card/60 text-editorial/60 hover:border-primary/50 hover:bg-primary/5 hover:text-primary",
        className
      )}
    >
      {isDragging ? (
        <CloudUploadIcon class="size-4.5 sm:size-5 animate-bounce" />
      ) : (
        <ImagePlusIcon class="size-4.5 sm:size-5" />
      )}
    </button>
  );
}

export default StripUploadTile;
