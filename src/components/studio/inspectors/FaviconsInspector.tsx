import { selectedImageId } from "../../../lib/stores/uiStore";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import { FaviconAppearanceControls } from "./favicons/FaviconAppearanceControls";
import { ManifestSettingsControls } from "./favicons/ManifestSettingsControls";
import { faviconEngine } from "../../../services/faviconEngine";
import { updateFaviconAppearance } from "../../../lib/stores/faviconStore";
import { toast } from "../../../lib/toastStore";

export function FaviconsInspector() {
  const activeId = selectedImageId.value;
  const currentImage =
    uploadedImages.value.find((img) => img.id === activeId) ||
    uploadedImages.value[0] ||
    null;

  const handleAutoDetectColor = async () => {
    if (!currentImage?.previewUrl) return;
    try {
      const img = await faviconEngine.loadImage(currentImage.previewUrl);
      const color = faviconEngine.detectBorderColor(img);
      updateFaviconAppearance({ hasBackground: true, backgroundColor: color });
      toast.success(`Color detectado: ${color}`);
    } catch {
      toast.error("No se pudo detectar el color de la imagen");
    }
  };

  return (
    <div class="flex flex-col h-full min-h-0 overflow-hidden p-1">
      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 custom-scrollbar space-y-5 touch-pan-y">
        {currentImage && (
          <>
            {/* SECCIÓN 1: APARIENCIA */}
            <div class="space-y-2.5">

              <div class="flex items-center gap-2 px-0.5">
                <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial">
                  Apariencia
                </span>
                <div class="h-px flex-1 bg-border-subtle" />
              </div>

              <div class="glass-inspector-section">
                <FaviconAppearanceControls onAutoDetectColor={handleAutoDetectColor} />
              </div>
            </div>

            {/* SECCIÓN 2: MANIFEST PWA */}
            <div class="space-y-2.5 pt-2">

              <div class="flex items-center gap-2 px-0.5">
                <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial">
                  Manifest PWA
                </span>
                <div class="h-px flex-1 bg-border-subtle" />
              </div>

              <div class="glass-inspector-section">
                <ManifestSettingsControls />
              </div>

            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default FaviconsInspector;
