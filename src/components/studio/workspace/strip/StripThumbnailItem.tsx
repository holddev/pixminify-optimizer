import { cn } from "../../../../lib/utils";
import { XIcon } from "lucide-preact";
import type { UploadedImage } from "../../../../lib/stores/uploadedImagesStore";
import Button from "../../../ui/Button";

interface StripThumbnailItemProps {
  image: UploadedImage;
  isActive: boolean;
  onSelect: () => void;
  onRemove: () => void;
}

export function StripThumbnailItem({
  image,
  isActive,
  onSelect,
  onRemove,
}: StripThumbnailItemProps) {
  return (
    <div class="relative shrink-0 group">
      {/* Delete Button */}
      <Button
        type="button"
        color="destructive"
        shape="pill"
        class={cn(
          "size-4 sm:size-4.5 p-0! absolute -top-0.5 -right-0.5 sm:-top-1 sm:-right-1 z-10 cursor-pointer shadow-md flex items-center justify-center before:absolute before:-inset-1 before:content-['']",
          isActive ? "opacity-100" : "sm:opacity-0 group-hover:opacity-100"
        )}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        aria-label={`Eliminar ${image.name}`}
      >
        <XIcon class="size-2.5 stroke-[2.5]" />
      </Button>

      {/* Thumbnail Button */}
      <button
        type="button"
        onClick={onSelect}
        class="size-11 sm:size-12.5 rounded-lg overflow-hidden cursor-pointer shadow-sm block focus-visible:ring-2 focus-visible:ring-primary/50 outline-none"
        aria-label={`Seleccionar imagen ${image.name}`}
      >
        <img
          src={image.thumbnailUrl || image.previewUrl}
          alt={image.name}
          class={cn(
            "w-full h-full object-cover grayscale-80 hover:grayscale-0 transition-all opacity-80",
            isActive ? "grayscale-0 opacity-100 scale-110" : "hover:scale-110 hover:opacity-100"
          )}
          loading="lazy"
          decoding="async"
        />
      </button>
    </div>
  );
}
