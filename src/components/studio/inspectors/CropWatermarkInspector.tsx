import {
  activeCropTab,
  setActiveCropTab,
} from "../../../lib/stores/cropWatermarkStore";
import { selectedImageId } from "../../../lib/stores/uiStore";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import Button from "../../ui/Button";
import { CropControls } from "./crop/CropControls";
import { WatermarkControls } from "./crop/WatermarkControls";
import { CropIcon, StampIcon, SlidersHorizontalIcon } from "lucide-preact";

export function CropWatermarkInspector() {
  const tab = activeCropTab.value;
  const activeId = selectedImageId.value;
  const currentImage =
    uploadedImages.value.find((img) => img.id === activeId) ||
    uploadedImages.value[0] ||
    null;

  // We retrieve natural dimensions if available
  const naturalWidth = currentImage?.naturalWidth || 1920;
  const naturalHeight = currentImage?.naturalHeight || 1080;

  return (
    <div class="flex flex-col h-full min-h-0 overflow-hidden p-1">
      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 custom-scrollbar space-y-4 touch-pan-y">
        {/* TOP TAB SWITCHER (SOLID/SOFT PATTERN) */}
        <div class="flex gap-2">
          <Button
            class="w-full text-xs font-mono gap-1.5"
            variant={tab === "crop" ? "solid" : "soft"}
            color="editorial"
            onClick={() => setActiveCropTab("crop")}
          >
            <CropIcon class="size-3.5" />
            <span>Recorte</span>
          </Button>

          <Button
            class="w-full text-xs font-mono gap-1.5"
            variant={tab === "watermark" ? "solid" : "soft"}
            color="editorial"
            onClick={() => setActiveCropTab("watermark")}
          >
            <StampIcon class="size-3.5" />
            <span>Marca</span>
          </Button>
        </div>

        {/* EMPTY STATE */}
        {!currentImage && (
          <div class="p-3 rounded-xl bg-card border border-white/5 flex items-center gap-2.5 text-editorial/70 select-none">
            <SlidersHorizontalIcon class="size-4 text-editorial/40 shrink-0" />
            <p class="text-xs font-mono leading-relaxed">
              Carga una imagen para personalizar el recorte y añadir tu marca de agua.
            </p>
          </div>
        )}

        {/* TAB 1: RECORTE */}
        {currentImage && tab === "crop" && (
          <CropControls
            naturalWidth={naturalWidth}
            naturalHeight={naturalHeight}
          />
        )}

        {/* TAB 2: MARCA DE AGUA */}
        {currentImage && tab === "watermark" && (
          <WatermarkControls />
        )}
      </div>
    </div>
  );
}

export default CropWatermarkInspector;
