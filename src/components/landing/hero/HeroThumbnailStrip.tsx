import { LayersIcon } from "lucide-preact";
import {
  uploadedImages,
  removeImage,
} from "../../../lib/stores/uploadedImagesStore";
import { useHorizontalStrip } from "../../../hooks/useHorizontalStrip";
import { HeroImageCard } from "./HeroImageCard";

/**
 * Isolated horizontally-virtualized thumbnail tray for the Hero upload card.
 * Keeps DOM size constant (~6–10 nodes) even with 400+ images loaded.
 */
export function HeroThumbnailStrip() {
  const images = uploadedImages.value;

  const { scrollRef, virtualItems, totalSize } = useHorizontalStrip({
    count: images.length,
    mobileItemWidth: 80, // w-20
    desktopItemWidth: 144, // sm:w-36
    mobileGap: 8, // gap-2
    desktopGap: 10, // sm:gap-2.5
    overscan: 4,
  });

  if (images.length === 0) {
    return (
      <div class="h-full flex items-center justify-center gap-2 sm:gap-2.5 px-2 text-editorial/65">
        <div class="size-7 sm:size-8 rounded-lg bg-editorial/10 border border-editorial/15 flex items-center justify-center text-editorial/70 shrink-0">
          <LayersIcon class="size-3.5 sm:size-4" />
        </div>
        <p class="text-[11px] sm:text-xs font-mono leading-snug">
          <span class="sm:hidden">Tus imágenes aparecerán aquí.</span>
          <span class="hidden sm:inline">
            Tus imágenes cargadas aparecerán aquí listas para el Studio.
          </span>
        </p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      class="h-full overflow-x-auto overflow-y-hidden custom-scrollbar no-scrollbar-mobile py-0.5 sm:pb-1.5 touch-pan-x"
    >
      <div class="relative h-full" style={{ width: `${totalSize}px` }}>
        {virtualItems.map((vItem) => {
          const img = images[vItem.index];
          if (!img) return null;

          return (
            <div
              key={img.id}
              style={{
                position: "absolute",
                top: "50%",
                left: 0,
                width: `${vItem.size}px`,
                transform: `translate3d(${vItem.start}px, -50%, 0)`,
                contain: "layout style",
              }}
            >
              <HeroImageCard image={img} onRemove={removeImage} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
