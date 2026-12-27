import {
  uploadedImages,
  removeImage,
} from "../../../../lib/stores/uploadedImagesStore";
import { selectedImageId, selectImage } from "../../../../lib/stores/index";
import { useHorizontalStrip } from "../../../../hooks/useHorizontalStrip";
import { StripThumbnailItem } from "./StripThumbnailItem";
import { StripEmptyQueue } from "./StripEmptyQueue";

/**
 * Isolated horizontally-virtualized thumbnail strip for Studio's BatchStrip.
 * Renders only visible thumbnails (~12–20 nodes) even with 400+ loaded images.
 */
export function StripThumbnailList() {
  const images = uploadedImages.value;
  const activeId = selectedImageId.value;

  const { scrollRef, virtualItems, totalSize } = useHorizontalStrip({
    count: images.length,
    mobileItemWidth: 44, // size-11
    desktopItemWidth: 50, // sm:size-12.5
    mobileGap: 6, // gap-1.5
    desktopGap: 8, // sm:gap-2
    overscan: 6,
    paddingStart: 2,
    paddingEnd: 6,
  });

  if (images.length === 0) {
    return (
      <div class="flex-1 min-w-0 flex items-center pt-1">
        <StripEmptyQueue />
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      class="flex-1 min-w-0 max-w-full overflow-x-auto overflow-y-hidden custom-scrollbar no-scrollbar-mobile pt-1.5 pb-0.5 select-none touch-pan-x"
    >
      <div
        class="relative h-11 sm:h-12.5"
        style={{ width: `${totalSize}px` }}
      >
        {virtualItems.map((vItem) => {
          const img = images[vItem.index];
          if (!img) return null;

          return (
            <div
              key={img.id}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: `${vItem.size}px`,
                transform: `translate3d(${vItem.start}px, 0, 0)`,
              }}
            >
              <StripThumbnailItem
                image={img}
                isActive={img.id === activeId}
                onSelect={() => selectImage(img.id)}
                onRemove={() => {
                  removeImage(img.id);
                  if (img.id === activeId) selectImage(null);
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
