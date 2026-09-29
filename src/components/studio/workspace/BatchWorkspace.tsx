import {
  uploadedImages,
  removeImage,
} from "../../../lib/stores/uploadedImagesStore";
import {
  batchProcessedFiles,
  batchSettings,
  compressorSettings,
  selectedImageId,
  disposeItemSignals,
  batchSoundEnabled,
  batchListColumns,
} from "../../../lib/stores/index";
import { useImageStats } from "../../../hooks/useImageStats";
import { useBatchProgress } from "../../../hooks/useBatchProgress";
import { CompactDropzone } from "./CompactDropzone";
import { BatchProgressHeader } from "./batch/BatchProgressHeader";
import { VirtualizedList } from "./batch/VirtualizedList";
import { toast } from "../../../lib/toastStore";
import { useCallback } from "preact/hooks";

interface BatchWorkspaceProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

export function BatchWorkspace({ onFilesSelected }: BatchWorkspaceProps) {
  const images = uploadedImages.value;
  const processedFiles = batchProcessedFiles.value;
  const bSettings = batchSettings.value;
  const cSettings = compressorSettings.value;
  const activeId = selectedImageId.value;
  const soundEnabled = batchSoundEnabled.value;
  const columns = batchListColumns.value;

  // metrics & savings
  const {
    allImagesOriginalSize,
    totalProcessedOriginalSize,
    totalProcessedCompressedSize,
    totalPercentChange,
  } = useImageStats(images, processedFiles);

  // execution progress, ETA, and sound notifications
  const {
    processedCount,
    isProcessing,
    etaText,
  } = useBatchProgress(images.length);

  const handleToggleSound = useCallback(() => {
    batchSoundEnabled.value = !soundEnabled;
    toast.info(
      !soundEnabled
        ? "Aviso activado al finalizar el lote"
        : "Aviso desactivado"
    );
  }, [soundEnabled]);


  const handleRemove = useCallback(
    (id: string) => {
      if (activeId === id) {
        selectedImageId.value = null;
      }
      removeImage(id);
      disposeItemSignals(id);
    }, [activeId]);

  const handleSelect = useCallback(
    (id: string) => {
      selectedImageId.value = id;
    }, []);

  const targetFormat = cSettings.format;

  return (
    <div class="flex flex-col gap-3 h-full overflow-hidden min-w-0">
      {/* Compact upload bar */}
      <CompactDropzone onFilesSelected={onFilesSelected} />

      {/* Sleek Progress & Summary Header */}
      <BatchProgressHeader
        total={images.length}
        processedCount={processedCount}
        allImagesOriginalSize={allImagesOriginalSize}
        totalProcessedOriginalSize={totalProcessedOriginalSize}
        totalProcessedCompressedSize={totalProcessedCompressedSize}
        totalPercentChange={totalPercentChange}
        isProcessing={isProcessing}
        hasProcessedFiles={processedFiles.length > 0}
        etaText={etaText}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
      />

      {/* Virtualized List (1 column or 2 columns) */}
      <VirtualizedList
        images={images}
        targetFormat={targetFormat}
        renameSettings={bSettings.rename}
        columns={columns}
        activeId={activeId}
        onSelect={handleSelect}
        onRemove={handleRemove}
      />
    </div>
  );
}
