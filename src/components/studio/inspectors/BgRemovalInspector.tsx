import {
  removalMethod,
  setRemovalMethod,
  type RemovalMethod,
} from "../../../lib/stores/bgRemovalStore";
import { selectedImageId } from "../../../lib/stores/uiStore";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import { cn } from "../../../lib/utils";
import { BgRemovalManualControls } from "./bgremoval/BgRemovalManualControls";
import { BgRemovalAiControls } from "./bgremoval/BgRemovalAiControls";
import { BgRemovalSamControls } from "./bgremoval/BgRemovalSamControls";
import {
  PipetteIcon,
  SparklesIcon,
  MousePointerClickIcon,
} from "lucide-preact";
import Button from "../../ui/Button";

interface ToolTab {
  id: RemovalMethod;
  label: string;
  icon: typeof PipetteIcon;
  title: string;
}

const TOOL_TABS: ToolTab[] = [
  {
    id: "magic-wand",
    label: "Color",
    icon: PipetteIcon,
    title: "Varita / Gotero de color",
  },
  {
    id: "ai",
    label: "Auto",
    icon: SparklesIcon,
    title: "IA automática · Quitar fondo",
  },
  {
    id: "sam",
    label: "Objeto",
    icon: MousePointerClickIcon,
    title: "Selector de objetos · SlimSAM-77",
  },
];

export function BgRemovalInspector() {
  const method = removalMethod.value;
  const activeId = selectedImageId.value;
  const currentImage =
    uploadedImages.value.find((img) => img.id === activeId) ||
    uploadedImages.value[0];
  const file = currentImage?.file;

  return (
    <div class="flex flex-col h-full min-h-0 overflow-hidden p-1">
      {/* SCROLLABLE INSPECTOR BODY */}
      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 custom-scrollbar space-y-4 touch-pan-y">
        {/* TOP METHOD SWITCHER — 3 COMPACT ICONS */}
        <div class="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-card/50 border border-white/8">
          {TOOL_TABS.map((tab) => {
            const TabIcon = tab.icon;
            const active = method === tab.id;

            return (
              <>

                <Button
                  variant={active ? "solid" : "soft"}
                  color="editorial"
                  type="button"
                  class="flex flex-col items-center jusitfy-center gap-1 
                  uppercase tracking-widest font-mono text-[9px] leading-none"
                  title={tab.title}
                  aria-label={tab.title}
                  aria-pressed={active}
                  onClick={() => setRemovalMethod(tab.id)}
                >
                  <TabIcon class="size-4" />
                  {tab.label}
                </Button>

              </>
            );
          })}
        </div>

        {/* ── TOOL 1: COLOR (GOTERO Y PINCELES) ── */}
        {method === "magic-wand" && activeId && (
          <BgRemovalManualControls activeId={activeId} />
        )}

        {/* ── TOOL 2: IA AUTO (MODELOS NEURONALES) ── */}
        {method === "ai" && activeId && (
          <BgRemovalAiControls activeId={activeId} file={file} />
        )}

        {/* ── TOOL 3: SELECTOR DE OBJETOS (SLIMSAM-77) ── */}
        {method === "sam" && activeId && (
          <BgRemovalSamControls activeId={activeId} file={file} />
        )}
      </div>
    </div>
  );
}

export default BgRemovalInspector;
