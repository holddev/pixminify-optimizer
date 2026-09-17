import type { UploadedImage } from "../../lib/stores/uploadedImagesStore";
import { formatBytes } from "../../lib/utils";
import { X } from "lucide-preact";

interface QueueCardProps {
  image: UploadedImage;
  onRemove: (id: string) => void;
}

export function QueueCard({ image, onRemove }: QueueCardProps) {
  const ext = image.name.split(".").pop()?.toUpperCase() || "IMG";

  return (
    <div class="group flex items-center gap-3 p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/6 hover:border-white/15 transition-all">
      <img
        src={image.thumbnailUrl || image.previewUrl}
        alt={image.name}
        class="size-11 rounded-lg object-cover border border-white/10 shrink-0 bg-black/40"
        loading="lazy"
      />
      <div class="min-w-0 flex-1">
        <p class="text-xs font-medium text-editorial truncate" title={image.name}>
          {image.name}
        </p>
        <div class="flex items-center gap-2 mt-0.5">
          <span class="text-[10px] font-mono text-text-muted">
            {formatBytes(image.size)}
          </span>
          <span class="text-white/10">•</span>
          <span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-white/[0.04] text-text-emerald">
            {ext}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onRemove(image.id)}
        title="Quitar imagen"
        class="p-1.5 rounded-lg text-text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors opacity-70 group-hover:opacity-100 cursor-pointer shrink-0"
      >
        <X class="size-3.5" />
      </button>
    </div>
  );
}

export default QueueCard;
