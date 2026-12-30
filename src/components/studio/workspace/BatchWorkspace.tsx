import { useCallback } from "preact/hooks";
import {
  uploadedImages,
  removeImage,
} from "../../../lib/stores/uploadedImagesStore";
import {
  batchSettings,
  compressorSettings,
  selectedImageId,
  disposeItemSignals,
  batchListColumns,
} from "../../../lib/stores/index";
import { BatchProgressHeader } from "./batch/BatchProgressHeader";
import { StudioEmptyState } from "./StudioEmptyState";
import { VirtualizedList } from "./batch/VirtualizedList";

export function BatchWorkspace() {
  const images = uploadedImages.value;
  const bSettings = batchSettings.value;
  const cSettings = compressorSettings.value;
  const columns = batchListColumns.value;

  const handleRemove = useCallback((id: string) => {
    if (selectedImageId.value === id) {
      selectedImageId.value = null;
    }
    removeImage(id);
    disposeItemSignals(id);
  }, []);

  const handleSelect = useCallback((id: string) => {
    selectedImageId.value = id;
  }, []);

  if (images.length === 0) {
    return <StudioEmptyState />;
  }

  return (
    <div class="flex flex-col flex-1 min-h-0 overflow-hidden min-w-0 rounded-xl bg-card/35 border border-white/[0.07]">
      {/* Integrated top progress & controls strip (isolated subscriptions) */}
      <BatchProgressHeader />

      {/* Flat virtualized file queue */}
      <VirtualizedList
        images={images}
        targetFormat={cSettings.format}
        renameSettings={bSettings.rename}
        columns={columns}
        onSelect={handleSelect}
        onRemove={handleRemove}
      />
    </div>
  );
}
