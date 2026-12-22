import { XIcon } from "lucide-preact";
import type { UploadedImage } from "../../../lib/stores/uploadedImagesStore";
import { formatBytes } from "../../../lib/utils";
import { Button } from "../../ui/Button";

interface HeroImageCardProps {
  image: UploadedImage;
  onRemove: (id: string) => void;
}

export function HeroImageCard({ image, onRemove }: HeroImageCardProps) {
  const ext = image.name.split(".").pop()?.toUpperCase() || "IMG";

  return (
    <div class="group/card relative isolate w-32 sm:w-36 h-[120px] sm:h-[130px] shrink-0 rounded-xl overflow-hidden bg-obsidian-light border-0 shadow-sm transition-transform duration-200">
      {/* Imagen a pantalla completa de la card con grayscale en reposo */}
      <img
        src={image.thumbnailUrl || image.previewUrl}
        alt={image.name}
        class="block w-full h-full object-cover grayscale-80 opacity-80 group-hover/card:grayscale-0 group-hover/card:opacity-100 group-hover/card:scale-105 transition-all duration-200"
        loading="lazy"
        decoding="async"
      />

      {/* Botón eliminar en hover */}
      <Button
        variant="solid"
        color="destructive"
        shape="pill"
        onClick={(e) => {
          e.stopPropagation();
          onRemove(image.id);
        }}
        title={`Quitar ${image.name}`}
        aria-label={`Quitar ${image.name}`}
        class="size-5 p-0! absolute top-1.5 right-1.5 z-20 shadow-md sm:opacity-0 sm:group-hover/card:opacity-100 focus-visible:opacity-100"
      >
        <XIcon class="size-3 stroke-[2.5]" />
      </Button>

      {/* Banner inferior con blur */}
      <div class="absolute -inset-x-px -bottom-px z-10 px-2.5 pt-1.5 pb-2 bg-obsidian/70 backdrop-blur-md border-0">
        <p
          class="text-[11px] font-medium text-editorial truncate leading-tight"
          title={image.name}
        >
          {image.name}
        </p>
        <div class="flex items-center justify-between gap-1.5 mt-0.5">
          <span class="text-[10px] font-mono text-editorial/70 leading-tight">
            {formatBytes(image.size)}
          </span>
          <span class="text-[9px] font-mono font-semibold text-primary leading-tight">
            {ext}
          </span>
        </div>
      </div>
    </div>
  );
}
