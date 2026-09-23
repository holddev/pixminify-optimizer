import { cn } from "../../../lib/utils";
import type { UploadedImage } from "../../../lib/stores/uploadedImagesStore";
import { removeImage } from "../../../lib/stores/uploadedImagesStore";
import {
  selectedImageId,
  selectImage,
  isInspectorOpen,
  isMobileInspectorOpen,
  toggleInspector,
  toggleMobileInspector,
} from "../../../lib/stores/index";
import { StripThumbnailItem } from "./strip/StripThumbnailItem";
import { StripActionDock } from "./strip/StripActionDock";
import { StripEmptyQueue } from "./strip/StripEmptyQueue";

interface BatchStripProps {
  images: UploadedImage[];
  class?: string;
  onDownload?: () => void;
  isCompressing?: boolean;
  canDownload?: boolean;
}

export function BatchStrip({
  images,
  class: className,
  onDownload,
  isCompressing = false,
  canDownload = true,
}: BatchStripProps) {
  const activeId = selectedImageId.value;
  const mobileInspectorOpen = isMobileInspectorOpen.value;
  const inspectorOpen = isInspectorOpen.value;

  return (
    <div
      class={cn(
        "pr-2 w-full min-w-0 max-w-full flex items-center justify-between gap-2 mb-1 shrink-0 overflow-hidden",
        className
      )}
    >
      {/* Scrollable Thumbnails */}
      {images.length > 0 ? (
        <div
          onWheel={(e) => {
            if (e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
          class="flex-1 min-w-0 max-w-full flex items-center gap-2 overflow-x-auto custom-scrollbar py-0.5 select-none scroll-smooth"
        >
          {images.map((img) => (
            <StripThumbnailItem
              key={img.id}
              image={img}
              isActive={img.id === activeId}
              onSelect={() => selectImage(img.id)}
              onRemove={() => {
                removeImage(img.id);
                if (img.id === activeId) selectImage(null);
              }}
            />
          ))}
        </div>
      ) : (
        <StripEmptyQueue />
      )}

      {/* Action Controls Dock */}
      <StripActionDock
        onDownload={onDownload}
        canDownload={canDownload}
        isCompressing={isCompressing}
        inspectorOpen={inspectorOpen}
        mobileInspectorOpen={mobileInspectorOpen}
        onToggleInspector={toggleInspector}
        onToggleMobileInspector={toggleMobileInspector}
      />
    </div>
  );
}

export default BatchStrip;
