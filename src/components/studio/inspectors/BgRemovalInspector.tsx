import {
  removalMethod,
  setRemovalMethod,
} from "../../../lib/stores/bgRemovalStore";
import { selectedImageId } from "../../../lib/stores/uiStore";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import Button from "../../ui/Button";
import { BgRemovalManualControls } from "./bgremoval/BgRemovalManualControls";
import { BgRemovalAiControls } from "./bgremoval/BgRemovalAiControls";
import { PipetteIcon, SparklesIcon } from "lucide-preact";

export function BgRemovalInspector() {
  const method = removalMethod.value;
  const activeId = selectedImageId.value;
  const currentImage = uploadedImages.value.find((img) => img.id === activeId) || uploadedImages.value[0];
  const file = currentImage?.file;

  return (
    <div class="flex flex-col h-full min-h-0 overflow-hidden p-1">
      {/* SCROLLABLE INSPECTOR BODY */}
      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 custom-scrollbar space-y-4 touch-pan-y">
        {/* TOP METHOD SWITCHER */}
        <div class="flex gap-2">
          <Button
            class="w-full text-xs font-mono gap-1.5"
            variant={method === "magic-wand" ? "solid" : "soft"}
            color="editorial"
            onClick={() => setRemovalMethod("magic-wand")}
          >
            <PipetteIcon class="size-3.5" />
            <span>Por Defecto</span>
          </Button>

          <Button
            class="w-full text-xs font-mono gap-1.5"
            variant={method === "ai" ? "solid" : "soft"}
            color="editorial"
            onClick={() => setRemovalMethod("ai")}
          >
            <SparklesIcon class="size-3.5" />
            <span>IA Local</span>
          </Button>
        </div>

        {/* ── MODE 1: MANUAL / DEFAULT (GOTERO Y PINCELES) ── */}
        {method === "magic-wand" && activeId && (
          <BgRemovalManualControls activeId={activeId} />
        )}

        {/* ── MODE 2: IA LOCAL (MODELOS NEURONALES) ── */}
        {method === "ai" && activeId && (
          <BgRemovalAiControls activeId={activeId} file={file} />
        )}
      </div>
    </div>
  );
}

export default BgRemovalInspector;
