import {
  clearAllImages,
  type UploadedImage,
} from "../../lib/imageStore";
import { Thumbnail } from "./Thumbnail";
import { Button } from "../ui/Button";
import { WandSparklesIcon } from "lucide-preact";

interface UploadSummaryProps {
  images: UploadedImage[];
  count: number;
  onGoToStudio: () => void;
}

export function UploadSummary({
  images,
  count,
  onGoToStudio,
}: UploadSummaryProps) {
  return (
    <div class="mt-6 space-y-3">
      {/* Grid header with count + clear all */}
      <div class="flex items-center justify-between">
        <p class="text-text-secondary text-sm font-medium">
          <span class="text-mint-neon font-bold">{count}</span>{" "}
          {count === 1 ? "imagen cargada" : "imágenes cargadas"}
        </p>
        <button
          type="button"
          onClick={clearAllImages}
          class="text-xs text-red-400/80 hover:text-red-400 transition-colors duration-200 underline underline-offset-2 cursor-pointer font-semibold"
        >
          Limpiar todo
        </button>
      </div>

      {/* Thumbnail list */}
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
        {images.map((image) => (
          <Thumbnail key={image.id} image={image} />
        ))}
      </div>

      <Button
        variant="primary"
        size="md"
        onClick={onGoToStudio}
        className="w-full sm:w-auto mt-3"
      >
        <WandSparklesIcon class="size-4" />
        <span>
          Procesar {count === 1 ? "imagen" : "imágenes"} en el Studio
        </span>
      </Button>

    </div>
  );
}
