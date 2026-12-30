import {
  watermarkMode,
  setWatermarkMode,
  watermarkLayout,
  updateWatermarkLayout,
  watermarkText,
  updateWatermarkText,
  watermarkLogo,
  updateWatermarkLogo,
  type AnchorPosition,
} from "../../../../lib/stores/cropWatermarkStore";
import Button from "../../../ui/Button";
import { Slider } from "../../../ui/Slider";
import { Toggle } from "../../../ui/Toggle";
import { WatermarkTextSection } from "./WatermarkTextSection";
import { WatermarkLogoSection } from "./WatermarkLogoSection";
import {
  TypeIcon,
  ImageIcon,
  ArrowUpLeftIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
  ArrowLeftIcon,
  DotIcon,
  ArrowRightIcon,
  ArrowDownLeftIcon,
  ArrowDownIcon,
  ArrowDownRightIcon,
} from "lucide-preact";

const ANCHOR_GRID: { id: AnchorPosition; label: string; icon: any }[] = [
  { id: "top-left", label: "Superior Izquierda", icon: ArrowUpLeftIcon },
  { id: "top-center", label: "Superior Centro", icon: ArrowUpIcon },
  { id: "top-right", label: "Superior Derecha", icon: ArrowUpRightIcon },
  { id: "center-left", label: "Centro Izquierda", icon: ArrowLeftIcon },
  { id: "center", label: "Centro", icon: DotIcon },
  { id: "center-right", label: "Centro Derecha", icon: ArrowRightIcon },
  { id: "bottom-left", label: "Inferior Izquierda", icon: ArrowDownLeftIcon },
  { id: "bottom-center", label: "Inferior Centro", icon: ArrowDownIcon },
  { id: "bottom-right", label: "Inferior Derecha", icon: ArrowDownRightIcon },
];

export function WatermarkControls() {
  const mode = watermarkMode.value;
  const layout = watermarkLayout.value;
  const currentOpacity =
    mode === "text" ? watermarkText.value.opacity : watermarkLogo.value.opacity;

  const handleOpacityChange = (val: number) => {
    if (mode === "text") {
      updateWatermarkText({ opacity: val });
    } else {
      updateWatermarkLogo({ opacity: val });
    }
  };

  return (
    <div class="space-y-4">
      {/* ── 1. SELECTOR DE MODO: TEXTO VS LOGO ── */}
      <div class="flex gap-2">
        <Button
          class="w-full flex flex-col text-xs font-mono gap-1.5"
          variant={mode === "text" ? "solid" : "soft"}
          color="editorial"
          onClick={() => setWatermarkMode("text")}
        >
          <TypeIcon class="size-5" />
          <span>Texto</span>
        </Button>

        <Button
          class="w-full flex flex-col text-xs font-mono gap-1.5"
          variant={mode === "logo" ? "solid" : "soft"}
          color="editorial"
          onClick={() => setWatermarkMode("logo")}
        >
          <ImageIcon class="size-5" />
          <span>Logo/Imagen</span>
        </Button>
      </div>

      {/* ── 2. SECCIÓN ESPECÍFICA DE MODO ── */}
      {mode === "text" ? <WatermarkTextSection /> : <WatermarkLogoSection />}

      {/* ── 3. OPACIDAD GENERAL ── */}
      <Slider
        label="Opacidad de la Marca"
        value={currentOpacity}
        min={5}
        max={100}
        step={1}
        unit="%"
        onChange={handleOpacityChange}
        color="emerald"
      />

      {/* ── 4. POSICIÓN Y ANCLAJE ── */}
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <label class="text-[10px] font-mono text-editorial/80 uppercase tracking-wider font-semibold">
            Posición de Anclaje
          </label>
        </div>

        {/* 3x3 Grid Buttons */}
        <div class="grid grid-cols-3 gap-1.5 p-1 max-w-[200px] mx-auto">
          {ANCHOR_GRID.map((anchor) => {
            const Icon = anchor.icon;
            const isSelected = layout.position === anchor.id;

            return (
              <Button
                key={anchor.id}
                type="button"
                onClick={() => updateWatermarkLayout({ position: anchor.id })}
                disabled={layout.isTiled}
                variant="solid"
                color={isSelected ? "primary" : "neutral"}
                title={anchor.label}
              >
                <Icon class="size-4 shrink-0" />
              </Button>
            );
          })}
        </div>
      </div>

      {/* ── 5. MÁRGENES / OFFSET ── */}
      <div
        class={
          layout.isTiled
            ? "space-y-2 opacity-40 pointer-events-none select-none transition-opacity"
            : "space-y-2 transition-opacity"
        }
      >
        <Slider
          label="Margen Horizontal (X)"
          value={layout.paddingX}
          min={0}
          max={120}
          step={2}
          unit="px"
          onChange={(val) => updateWatermarkLayout({ paddingX: val })}
          color="emerald"
        />

        <Slider
          label="Margen Vertical (Y)"
          value={layout.paddingY}
          min={0}
          max={120}
          step={2}
          unit="px"
          onChange={(val) => updateWatermarkLayout({ paddingY: val })}
          color="emerald"
        />
      </div>

      {/* ── 6. MODO MOSAICO / PATRÓN REPETIDO ── */}
      <div class="p-2.5 rounded-xl bg-card/30 border border-white/5 space-y-2.5">
        <Toggle
          label="Modo Mosaico"
          checked={layout.isTiled}
          onChange={(val) => updateWatermarkLayout({ isTiled: val })}
        />

        {layout.isTiled && (
          <Slider
            label="Espaciado del Mosaico"
            value={layout.tileSpacing}
            min={40}
            max={200}
            step={5}
            unit="px"
            onChange={(val) => updateWatermarkLayout({ tileSpacing: val })}
            color="emerald"
          />
        )}
      </div>
    </div>
  );
}
