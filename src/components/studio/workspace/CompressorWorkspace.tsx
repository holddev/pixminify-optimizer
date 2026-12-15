import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import {
  selectedImageId,
  selectImage,
  compressorSettings,
} from "../../../lib/stores/index";
import { useImageCompression } from "../../../hooks/useImageCompression";
import { useCompressorStats } from "../../../hooks/useCompressorStats";
import { CompareCanvas } from "./CompareCanvas";
import { DropzoneArea } from "../../upload/DropzoneArea";

interface CompressorWorkspaceProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

export function CompressorWorkspace({ onFilesSelected }: CompressorWorkspaceProps) {
  const images = uploadedImages.value;
  const activeId = selectedImageId.value;

  // Auto-select first image if none selected
  const selected =
    images.find((img) => img.id === activeId) || images[0] || null;
  if (selected && activeId !== selected.id) {
    selectImage(selected.id);
  }

  // Live image compression hook
  const { compressionResult, isCompressing: compressing } = useImageCompression({
    selectedImage: selected,
    settings: compressorSettings.value,
  });

  // Calculate and format metrics (SRP)
  const {
    originalSizeText,
    compressedSizeText,
    savedPercent,
    savedPercentText,
    isIncreased,
    resultLabelText,
    resultFormatText,
  } = useCompressorStats({
    selectedImage: selected,
    compressionResult,
    settings: compressorSettings.value,
    isCompressing: compressing,
  });

  return (
    <div class="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar min-w-0 overscroll-contain touch-pan-y">
      {/* Before/After Comparison or Reusable DropzoneArea when empty */}
      {selected ? (
        <div class="relative flex-1 min-h-0 rounded-lg overflow-hidden">
          <CompareCanvas
            originalSrc={selected.previewUrl}
            resultSrc={compressionResult?.blobUrl || selected.previewUrl}
            originalLabel="Original"
            resultLabel={resultLabelText}
            resultLabelShort={resultFormatText}
            class="h-full"
            originalBytes={selected.size}
            compressedBytes={compressionResult?.compressedSize}
            originalSizeText={originalSizeText}
            compressedSizeText={compressedSizeText}
            savedPercent={savedPercent}
            savedPercentText={savedPercentText}
            isIncrease={isIncreased}
          />
        </div>
      ) : (
        <div class="flex-1 flex flex-col justify-center min-h-0 py-4">
          <DropzoneArea onFilesSelected={onFilesSelected} class="w-full max-w-3xl mx-auto" />
        </div>
      )}
    </div>
  );
}

export default CompressorWorkspace;
