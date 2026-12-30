import type { ComponentType } from "preact";
import { FolderDownIcon } from "lucide-preact";
import { cn } from "../../../lib/utils";
import { hasImages } from "../../../lib/stores/uploadedImagesStore";
import {
  activeTool,
  selectedImageId,
  isInspectorOpen,
  toggleInspector,
  compressorSettings,
  currentCompressionResult,
  isCompressing,
  results as bgResults,
  isProcessing as isBgProcessing,
  engineImageId,
  isProcessingCrop,
  isGeneratingFavicons,
} from "../../../lib/stores/index";
import { bgRemovalEngine } from "../../../services/bgRemovalEngine";
import {
  downloadCurrentImage,
  downloadCurrentCutout,
  downloadCurrentCropWatermark,
  downloadCurrentFaviconsZip,
} from "../../../utils/download";
import { useDropzone } from "../../../hooks/useDropzone";
import { isDraggingFiles } from "../../../hooks/useGlobalDropzone";
import { StripThumbnailList } from "./strip/StripThumbnailList";
import { StripUploadTile } from "./strip/StripUploadTile";
import { StripActionDock } from "./strip/StripActionDock";

interface BatchStripProps {
  onFilesSelected: (files: FileList | File[]) => void;
  class?: string;
}

interface ToolDockAction {
  onDownload: () => void;
  isProcessing: boolean;
  canDownload: boolean;
  downloadTitle?: string;
  downloadIcon?: ComponentType<{ class?: string }>;
}

/**
 * Isolated dock subscription so processing/tool/inspector state updates
 * never trigger a re-render of the thumbnail strip.
 */
function StripToolDock() {
  const tool = activeTool.value;
  const inspectorOpen = isInspectorOpen.value;
  const hasAny = hasImages.value;
  const activeId = selectedImageId.value;

  const resolveAction = (): ToolDockAction | null => {
    switch (tool) {
      case "compressor":
        return {
          onDownload: downloadCurrentImage,
          isProcessing: isCompressing.value,
          canDownload: Boolean(
            hasAny &&
              (compressorSettings.value.format === "original" ||
                currentCompressionResult.value)
          ),
        };
      case "remove-bg":
        return {
          onDownload: downloadCurrentCutout,
          isProcessing: isBgProcessing.value,
          canDownload: Boolean(
            hasAny &&
              activeId &&
              (bgResults.value[activeId] ||
                (engineImageId.value === activeId && bgRemovalEngine.hasEdits))
          ),
        };
      case "crop":
        return {
          onDownload: downloadCurrentCropWatermark,
          isProcessing: isProcessingCrop.value,
          canDownload: Boolean(hasAny && activeId),
        };
      case "favicons":
        return {
          onDownload: downloadCurrentFaviconsZip,
          isProcessing: isGeneratingFavicons.value,
          canDownload: Boolean(hasAny && activeId),
          downloadTitle: "Descargar ZIP",
          downloadIcon: FolderDownIcon,
        };
      case "batch":
        return null;
    }
  };

  const action = resolveAction();

  return (
    <StripActionDock
      onDownload={action?.onDownload}
      canDownload={action?.canDownload ?? false}
      isProcessing={action?.isProcessing ?? false}
      inspectorOpen={inspectorOpen}
      onToggleInspector={toggleInspector}
      downloadTitle={action?.downloadTitle}
      downloadIcon={action?.downloadIcon}
    />
  );
}

export function BatchStrip({
  onFilesSelected,
  class: className,
}: BatchStripProps) {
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
      {/* Upload Tile pinned on the left + Horizontally Virtualized Thumbnails */}
      <div class="flex-1 min-w-0 max-w-full flex items-center gap-1.5 sm:gap-2 select-none">
        <div class="pt-1.5 pb-0.5 shrink-0">
          <StripUploadTile onClick={openPicker} isDragging={dragging} />
        </div>
        <StripThumbnailList />
      </div>

      {/* Action Controls Dock */}
      <StripToolDock />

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
