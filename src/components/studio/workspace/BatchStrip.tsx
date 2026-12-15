import { cn } from "../../../lib/utils";
import type { UploadedImage } from "../../../lib/stores/uploadedImagesStore";
import { removeImage } from "../../../lib/stores/uploadedImagesStore";
import {
  selectedImageId,
  selectImage,
  isInspectorOpen,
  toggleInspector,
} from "../../../lib/stores/index";
import { useDropzone } from "../../../hooks/useDropzone";
import { isDraggingFiles } from "../../../hooks/useGlobalDropzone";
import { StripThumbnailItem } from "./strip/StripThumbnailItem";
import { StripUploadTile } from "./strip/StripUploadTile";
import { StripActionDock } from "./strip/StripActionDock";
import { StripEmptyQueue } from "./strip/StripEmptyQueue";

import type { ComponentType } from "preact";

interface BatchStripProps {
  images: UploadedImage[];
  onFilesSelected: (files: FileList | File[]) => void;
  class?: string;
  onDownload?: () => void;
  isCompressing?: boolean;
  canDownload?: boolean;
  downloadTitle?: string;
  downloadIcon?: ComponentType<{ class?: string }>;
}

export function BatchStrip({
  images,
  onFilesSelected,
  class: className,
  onDownload,
  isCompressing = false,
  canDownload = true,
  downloadTitle,
  downloadIcon,
}: BatchStripProps) {
  const activeId = selectedImageId.value;
  const inspectorOpen = isInspectorOpen.value;
  const dragging = isDraggingFiles.value;

  const {
    fileInputRef,
    openPicker,
    onFileInputChange,
    acceptedMimeTypes,
  } = useDropzone({
    onFilesSelected,
    enableGlobalPaste: false,
  });

  return (
    <div
      class={cn(
        "pr-1 sm:pr-2 w-full min-w-0 max-w-full flex items-center justify-between gap-1.5 sm:gap-2 mx-0.5 mt-0 mb-0.5 sm:m-1 shrink-0 overflow-hidden",
        className
      )}
    >
      {/* Scrollable Thumbnails + Upload Tile */}
      <div
        onWheel={(e) => {
          if (e.deltaY !== 0) {
            e.currentTarget.scrollLeft += e.deltaY;
          }
        }}
        class="flex-1 min-w-0 max-w-full flex items-center gap-1.5 sm:gap-2 overflow-x-auto custom-scrollbar no-scrollbar-mobile pt-1 select-none scroll-smooth touch-pan-x"
      >
        <StripUploadTile onClick={openPicker} isDragging={dragging} />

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

        {images.length === 0 && <StripEmptyQueue />}
      </div>

      {/* Action Controls Dock */}
      <StripActionDock
        onDownload={onDownload}
        canDownload={canDownload}
        isCompressing={isCompressing}
        inspectorOpen={inspectorOpen}
        onToggleInspector={toggleInspector}
        downloadTitle={downloadTitle}
        downloadIcon={downloadIcon}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept={acceptedMimeTypes}
        multiple
        class="sr-only"
        onChange={onFileInputChange}
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  );
}

export default BatchStrip;
