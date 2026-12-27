import {
  cropCamera,
  resetCropCamera,
  selectedAspectRatio,
  setAspectRatio,
  rotate90Clockwise,
  rotate90CounterClockwise,
  toggleFlipH,
  toggleFlipV,
  flipH,
  flipV,
  resetCropAndTransforms,
  type AspectRatioPreset,
} from "../../../../lib/stores/cropWatermarkStore";
import Button from "../../../ui/Button";
import {
  RotateCcwIcon,
  RotateCwIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  RefreshCwIcon,
  ScanIcon,
} from "lucide-preact";

const QUICK_RATIOS: { id: AspectRatioPreset; label: string }[] = [
  { id: "free", label: "Libre" },
  { id: "1:1", label: "1:1" },
  { id: "16:9", label: "16:9" },
  { id: "9:16", label: "9:16" },
];

export function CropFloatingBar() {
  const currentPreset = selectedAspectRatio.value;
  const zoom = cropCamera.value.zoom;
  const isZoomed = zoom > 1.05;

  return (
    <div class="flex items-center gap-1 sm:gap-1.5 p-1 rounded-lg bg-obsidian border border-white/10 shadow-md select-none max-w-full overflow-x-auto custom-scrollbar">
      {/* ── 1. SELECTOR RÁPIDO DE RATIOS ── */}
      <div class="flex items-center gap-1 bg-card p-0.5 rounded-lg border border-white/5">
        {QUICK_RATIOS.map((r) => {
          const isSelected = currentPreset === r.id;
          return (
            <Button
              key={r.id}
              class="text-[10px] font-mono py-1 px-2 sm:px-2.5"
              variant={isSelected ? "solid" : "ghost"}
              color="editorial"
              onClick={() => setAspectRatio(r.id)}
              type="button"
            >
              {r.label}
            </Button>
          );
        })}
      </div>

      <div class="h-4 w-px bg-editorial/30 mx-0.5" />

      {/* ── 2. GIRO RÁPIDO Y VOLTEO ── */}
      <div class="flex items-center gap-1">
        <Button
          variant="soft"
          color="editorial"
          class="p-1.5"
          onClick={rotate90CounterClockwise}
          title="Girar 90° antihorario"
        >
          <RotateCcwIcon class="size-3.5" />
        </Button>

        <Button
          variant="soft"
          color="editorial"
          class="p-1.5"
          onClick={rotate90Clockwise}
          title="Girar 90° horario"
        >
          <RotateCwIcon class="size-3.5" />
        </Button>

        {/* Volteos: ocultos en móvil (disponibles en el inspector de Recorte) */}
        <div class="hidden sm:flex items-center gap-1">
          <Button
            variant={flipH.value ? "solid" : "soft"}
            color="editorial"
            class="p-1.5"
            onClick={toggleFlipH}
            title="Voltear Horizontal"
          >
            <FlipHorizontalIcon class="size-3.5" />
          </Button>

          <Button
            variant={flipV.value ? "solid" : "soft"}
            color="editorial"
            class="p-1.5"
            onClick={toggleFlipV}
            title="Voltear Vertical"
          >
            <FlipVerticalIcon class="size-3.5" />
          </Button>
        </div>
      </div>

      {/* ── 3. VER TODO (SOLO VISIBLE CUANDO HAY AUTO-ZOOM) ── */}
      {isZoomed && (
        <>
          <div class="h-4 w-px bg-editorial/30 mx-0.5" />
          <Button
            variant="soft"
            color="primary"
            class="text-[10px] font-mono py-1 px-2 gap-1 tabular-nums"
            onClick={resetCropCamera}
            title="Ver imagen completa"
          >
            <ScanIcon class="size-3" />
            <span>{Math.round(zoom * 100)}%</span>
          </Button>
        </>
      )}

      <div class="h-4 w-px bg-editorial/30 mx-0.5" />

      {/* ── 4. RESETEAR RECORTE Y ZOOM ── */}
      <Button
        variant="ghost"
        color="destructive"
        class="p-1.5 rounded-lg"
        onClick={resetCropAndTransforms}
        title="Restablecer recorte"
      >
        <RefreshCwIcon class="size-3.5" />
      </Button>
    </div>
  );
}
