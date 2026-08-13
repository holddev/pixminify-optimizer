import { XIcon } from "lucide-preact";
import { removeImage, type UploadedImage } from "../../lib/imageStore";
import { formatBytes } from "../../lib/utils";

interface ThumbnailProps {
  image: UploadedImage;
}

export function Thumbnail({ image }: ThumbnailProps) {
  return (
    <div key={image.id} class="group relative aspect-square rounded-xl overflow-hidden shadow-md shadow-teal-cyan/10 bg-obsidian-light hover:shadow-teal-cyan/30 transition-all duration-300 content-visibility-auto">

      <img
        src={image.thumbnailUrl || image.previewUrl}
        alt={image.name}
        loading="lazy"
        decoding="async"
        class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      />

      <div class="absolute inset-0 bg-linear-to-t from-obsidian-dark/95 via-obsidian-dark/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-1.5">

        <div class="flex-1 min-w-0 flex flex-col justify-end ">
          <p
            class="text-text-primary text-[11px] font-medium truncate leading-tight"
            title={image.name}
          >
            {image.name}
          </p>
          <p class="text-text-muted text-[9px] font-mono mt-0.5">
            {formatBytes(image.size)}
          </p>
        </div>
      </div>


      <button
        type="button"
        onClick={() => removeImage(image.id)}
        aria-label={`Eliminar ${image.name}`}
        class="absolute top-1.5 right-1.5 size-7 flex items-center justify-center rounded-full bg-obsidian-dark/60 backdrop-blur-sm text-text-muted border border-teal-cyan/10 opacity-0 group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 hover:rotate-90 transition-all duration-300 z-10"
      >
        <XIcon class="size-4" />
      </button>
    </div>
  );
}