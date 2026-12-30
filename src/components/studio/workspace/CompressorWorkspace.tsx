import { useEffect } from "preact/hooks";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import {
  selectedImageId,
  selectImage,
  compressorSettings,
} from "../../../lib/stores/index";
import { useImageCompression } from "../../../hooks/useImageCompression";
import { useCompressorStats } from "../../../hooks/useCompressorStats";
import { CompareCanvas } from "./CompareCanvas";
import { StudioEmptyState } from "./StudioEmptyState";

export function CompressorWorkspace() {
  const images = uploadedImages.value;
  const activeId = selectedImageId.value;

  // Auto-select first image if none selected
  const selected =
    images.find((img) => img.id === activeId) || images[0] || null;

  useEffect(() => {
    if (selected && activeId !== selected.id) {
      selectImage(selected.id);
    }
  }, [selected?.id, activeId]);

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

  if (!selected) {
    return <StudioEmptyState />;
  }

  return (
    <div class="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar min-w-0 overscroll-contain touch-pan-y">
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
    </div>
  );
}

export default CompressorWorkspace;
