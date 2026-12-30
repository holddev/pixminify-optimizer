import type { ComponentType } from "preact";
import {
  selectedAspectRatio,
  setAspectRatio,
  cropRect,
  rotationAngle,
  fineRotationAngle,
  setFineRotation,
  rotate90Clockwise,
  rotate90CounterClockwise,
  toggleFlipH,
  toggleFlipV,
  flipH,
  flipV,
  resetCropAndTransforms,
  type AspectRatioPreset,
} from "../../../../lib/stores/cropWatermarkStore";
import { SOCIAL_PRESETS_INFO } from "../../../../utils/cropGeometry";
import Button from "../../../ui/Button";
import { Slider } from "../../../ui/Slider";
import {
  RotateCcwIcon,
  RotateCwIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  Maximize2Icon,
  SquareIcon,
  SmartphoneIcon,
  TvIcon,
  ImageIcon,
  MonitorIcon,
  CameraIcon,
  FilmIcon,
  RefreshCwIcon,
  RectangleVerticalIcon,
} from "lucide-preact";

interface CropControlsProps {
  naturalWidth: number;
  naturalHeight: number;
}

const PRESET_ICONS: Record<AspectRatioPreset, ComponentType<{ class?: string }>> = {
  free: Maximize2Icon,
  "1:1": SquareIcon,
  "9:16": SmartphoneIcon,
  "16:9": TvIcon,
  "4:5": ImageIcon,
  "4:3": MonitorIcon,
  "3:2": CameraIcon,
  "2:3": RectangleVerticalIcon,
  "21:9": FilmIcon,
};

const PRESET_LIST: AspectRatioPreset[] = [
  "free",
  "1:1",
  "9:16",
  "16:9",
  "4:5",
  "4:3",
  "3:2",
  "2:3",
  "21:9",
];

/**
 * Isolated readout so 60fps crop-box drag updates never re-render
 * the preset grid, transform buttons, or rotation slider.
 */
function CropDimensionsBadge({
  naturalWidth,
  naturalHeight,
}: CropControlsProps) {
  const currentRect = cropRect.value;
  const isRotated90 = Math.abs(rotationAngle.value % 180) === 90;
  const effectiveBaseW = isRotated90 ? naturalHeight : naturalWidth;
  const effectiveBaseH = isRotated90 ? naturalWidth : naturalHeight;

  const cropPxW =
    effectiveBaseW > 0 ? Math.max(1, Math.round(currentRect.width * effectiveBaseW)) : 0;
  const cropPxH =
    effectiveBaseH > 0 ? Math.max(1, Math.round(currentRect.height * effectiveBaseH)) : 0;

  return (
    <div class="p-2.5 rounded-lg bg-card/50 border border-white/10 flex items-center justify-between">
      <span class="text-[11px] font-mono text-editorial/80">Recorte Resultante</span>
      <div class="flex items-center gap-1.5 font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20 tabular-nums">
        <span>{cropPxW || "—"}</span>
        <span class="text-editorial/40 font-normal">×</span>
        <span>{cropPxH || "—"}</span>
        <span class="text-[9px] text-editorial/60 font-normal">px</span>
      </div>
    </div>
  );
}

export function CropControls({ naturalWidth, naturalHeight }: CropControlsProps) {
  const currentPreset = selectedAspectRatio.value;

  return (
    <div class="space-y-4">
      {/* ── 1. PRESETS DE PROPORCIÓN Y REDES ── */}
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <label class="text-[10px] font-mono text-editorial/80 uppercase tracking-wider font-semibold">
            Proporción & Formato
          </label>
        </div>

        <div class="grid grid-cols-3 gap-1.5">
          {PRESET_LIST.map((preset) => {
            const Icon = PRESET_ICONS[preset];
            const isSelected = currentPreset === preset;
            const info = SOCIAL_PRESETS_INFO[preset];

            return (
              <Button
                key={preset}
                variant={isSelected ? "soft" : "ghost"}
                class="flex flex-col items-center"
                color={isSelected ? "primary" : "neutral"}
                onClick={() => setAspectRatio(preset)}
                title={`${info.label} (${info.ratioText}): ${info.description}`}
              >
                <Icon class="size-4 shrink-0" />
                <span class="text-[10px] font-mono font-medium leading-none truncate max-w-full">
                  {info.label}
                </span>
                <span class="text-[8px] font-mono opacity-60 leading-none">
                  {preset === "free" ? "[]" : preset}
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      {/* ── 2. DIMENSIONES EN VIVO (AISLADO) ── */}
      <CropDimensionsBadge
        naturalWidth={naturalWidth}
        naturalHeight={naturalHeight}
      />

      {/* ── 3. TRANSFORMACIONES & GIRO ── */}
      <div class="space-y-2">
        <label class="text-[10px] font-mono text-editorial/80 uppercase tracking-wider font-semibold block">
          Giro y Transformación
        </label>
        <div class="grid grid-cols-4 gap-1.5">
          <Button
            variant="soft"
            color="editorial"
            class="text-xs p-2 gap-1 flex flex-col items-center justify-center h-auto py-2"
            onClick={rotate90CounterClockwise}
            title="Girar 90° a la izquierda"
          >
            <RotateCcwIcon class="size-3.5 text-editorial" />
            <span class="text-[9px] font-mono">↺ 90°</span>
          </Button>

          <Button
            variant="soft"
            color="editorial"
            class="text-xs p-2 gap-1 flex flex-col items-center justify-center h-auto py-2"
            onClick={rotate90Clockwise}
            title="Girar 90° a la derecha"
          >
            <RotateCwIcon class="size-3.5 text-editorial" />
            <span class="text-[9px] font-mono">↻ 90°</span>
          </Button>

          <Button
            variant={flipH.value ? "solid" : "soft"}
            color="editorial"
            class="text-xs p-2 gap-1 flex flex-col items-center justify-center h-auto py-2"
            onClick={toggleFlipH}
            title="Voltear Horizontalmente"
          >
            <FlipHorizontalIcon class="size-3.5" />
            <span class="text-[9px] font-mono">Voltear H</span>
          </Button>

          <Button
            variant={flipV.value ? "solid" : "soft"}
            color="editorial"
            class="text-xs p-2 gap-1 flex flex-col items-center justify-center h-auto py-2"
            onClick={toggleFlipV}
            title="Voltear Verticalmente"
          >
            <FlipVerticalIcon class="size-3.5" />
            <span class="text-[9px] font-mono">Voltear V</span>
          </Button>
        </div>
      </div>

      {/* ── 4. ROTACIÓN FINA (SLIDER) ── */}
      <Slider
        label="Ángulo Fino"
        value={fineRotationAngle.value}
        min={-45}
        max={45}
        step={1}
        unit="°"
        onChange={setFineRotation}
        color="emerald"
      />

      {/* ── 5. RESETEAR RECORTE ── */}
      <Button
        variant="ghost"
        color="destructive"
        class="w-full text-xs font-mono gap-1.5 py-1.5"
        onClick={resetCropAndTransforms}
      >
        <RefreshCwIcon class="size-3.5" />
        <span>Restablecer Recorte Completo</span>
      </Button>
    </div>
  );
}
