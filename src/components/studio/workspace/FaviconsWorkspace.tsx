import { useEffect } from "preact/hooks";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import { selectedImageId, selectImage } from "../../../lib/stores/uiStore";
import { useFaviconGenerator } from "../../../hooks/useFaviconGenerator";
import { StudioEmptyState } from "./StudioEmptyState";
import { DeviceSimulatorCard } from "./favicons/DeviceSimulatorCard";
import { IconMatrixCard } from "./favicons/IconMatrixCard";
import { CodeSnippetCard } from "./favicons/CodeSnippetCard";
import { ManifestCard } from "./favicons/ManifestCard";

export function FaviconsWorkspace() {
  const images = uploadedImages.value;
  const activeId = selectedImageId.value;

  const selected =
    images.find((img) => img.id === activeId) || images[0] || null;

  useEffect(() => {
    if (selected && activeId !== selected.id) {
      selectImage(selected.id);
    }
  }, [selected?.id, activeId]);

  const {
    previews,
    manifestJson,
    handleDownloadSingle,
    handleDownloadIco,
  } = useFaviconGenerator({
    selectedImage: selected,
  });

  if (!selected) {
    return <StudioEmptyState />;
  }

  return (
    <div class="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar min-w-0 overscroll-contain touch-pan-y select-none">
      {/* Main Bento Grid Workspace */}
      <div class="flex-1 min-h-0 flex flex-col gap-3 pb-4">
        {/* Bento Row 1: Full-Width Context Simulator */}
        <DeviceSimulatorCard
          icon16={previews.p16}
          icon32={previews.p32}
          icon180={previews.p180}
          icon192={previews.p192}
        />

        {/* Bento Row 2: Full-Width Generated Formats Matrix */}
        <IconMatrixCard
          previews={previews}
          onDownloadSingle={handleDownloadSingle}
          onDownloadIco={handleDownloadIco}
        />

        {/* Bento Row 3: Code Snippet (Col 1) + Web App Manifest (Col 2) */}
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
          <CodeSnippetCard />

          <ManifestCard manifestJson={manifestJson} />
        </div>
      </div>
    </div>
  );
}

export default FaviconsWorkspace;
