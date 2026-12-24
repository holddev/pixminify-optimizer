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
    <div class="group/card relative isolate w-20 h-[74px] sm:w-36 sm:h-[130px] shrink-0 rounded-lg sm:rounded-xl overflow-hidden bg-obsidian-light border-0 shadow-sm transition-transform duration-200">
      {/* Imagen a pantalla completa (color pleno en móvil, grayscale en reposo en escritorio) */}
      <img
        src={image.thumbnailUrl || image.previewUrl}
        alt={image.name}
        class="block w-full h-full object-cover sm:grayscale-80 sm:opacity-80 sm:group-hover/card:grayscale-0 sm:group-hover/card:opacity-100 sm:group-hover/card:scale-105 transition-all duration-200"
        loading="lazy"
        decoding="async"
      />

      {/* Botón eliminar (siempre visible en móvil, en hover en escritorio) */}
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
        class="size-4.5 sm:size-5 p-0! absolute top-1 right-1 sm:top-1.5 sm:right-1.5 z-20 shadow-md sm:opacity-0 sm:group-hover/card:opacity-100 focus-visible:opacity-100"
      >
        <XIcon class="size-2.5 sm:size-3 stroke-[2.5]" />
      </Button>

      {/* Banner inferior compacto con blur */}
      <div class="absolute -inset-x-px -bottom-px z-10 px-1.5 py-1 sm:px-2.5 sm:pt-1.5 sm:pb-2 bg-obsidian/70 backdrop-blur-md border-0">
        <p
          class="hidden sm:block text-[11px] font-medium text-editorial truncate leading-tight"
          title={image.name}
        >
          {image.name}
        </p>
        <div class="flex items-center justify-center sm:justify-between gap-1.5 sm:mt-0.5">
          <span class="text-[9px] sm:text-[10px] font-mono text-editorial/85 sm:text-editorial/70 leading-tight whitespace-nowrap">
            {formatBytes(image.size)}
          </span>
          <span class="hidden sm:inline text-[9px] font-mono font-semibold text-primary leading-tight">
            {ext}
          </span>
        </div>
      </div>
    </div>
  );
}
