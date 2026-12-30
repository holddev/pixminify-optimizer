import {
  magicTolerance,
  magicFeather,
  magicExpand,
  magicMode,
  magicInvert,
  brushSize,
  setBrushSize,
  colorSamples,
  setMagicTolerance,
  setMagicFeather,
  setMagicExpand,
  setMagicMode,
  toggleMagicInvert,
  removeColorSample,
  resetMagicWand,
} from "../../../../lib/stores/bgRemovalStore";
import { Slider } from "../../../ui/Slider";
import Button from "../../../ui/Button";
import { cn } from "../../../../lib/utils";
import {
  RotateCcwIcon,
  RepeatIcon,
  LinkIcon,
  GlobeIcon,
  XIcon,
} from "lucide-preact";

interface Props {
  activeId?: string;
}

export function BgRemovalManualControls({ activeId }: Props) {
  const currentBrushSize = brushSize.value;
  const tolerance = magicTolerance.value;
  const feather = magicFeather.value;
  const expand = magicExpand.value;
  const mode = magicMode.value;
  const invert = magicInvert.value;
  const samples = colorSamples.value;

  return (
    <div class="space-y-3.5">
      {/* ALCANCE DEL FONDO */}
      <div class="space-y-1.5">
        <div class="flex items-center gap-2 px-0.5">
          <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial">
            Alcance de selección
          </span>
          <div class="h-px flex-1 bg-border-subtle" />
        </div>

        <div class="flex gap-2">
          <Button
            class="w-full text-xs font-mono gap-1.5"
            variant={mode === "connected" ? "soft" : "outline"}
            color="editorial"
            onClick={() => setMagicMode("connected", activeId)}
            title="Conectada (Solo región contigua)"
          >
            <LinkIcon class="size-3" />
            <span>Conectada</span>
          </Button>

          <Button
            class="w-full text-xs font-mono gap-1.5"
            variant={mode === "global" ? "soft" : "outline"}
            color="editorial"
            onClick={() => setMagicMode("global", activeId)}
            title="Global (Toda la imagen)"
          >
            <GlobeIcon class="size-3" />
            <span>Global</span>
          </Button>
        </div>
      </div>

      {/* AJUSTES DE RECORTE Y PINCEL (SLIDERS) */}
      <div class="glass-inspector-section space-y-3.5">
        <Slider
          label="Tolerancia de color"
          value={tolerance}
          min={1}
          max={100}
          onChange={(val) => setMagicTolerance(val, activeId)}
        />

        <Slider
          label="Expandir recorte (Halos)"
          value={expand}
          min={0}
          max={12}
          unit="px"
          onChange={(val) => setMagicExpand(val, activeId)}
        />

        <Slider
          label="Suavizado de bordes"
          value={feather}
          min={0}
          max={15}
          unit="px"
          onChange={(val) => setMagicFeather(val, activeId)}
        />

        <Slider
          label="Tamaño del Pincel"
          value={currentBrushSize}
          min={5}
          max={120}
          unit="px"
          onChange={(val) => setBrushSize(val)}
        />
      </div>

      {/* MUESTRAS DE COLOR SELECCIONADAS */}
      <div class="space-y-2 pt-1">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2 px-0.5">
            <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial">
              Seleccionados ({samples.length})
            </span>
            <div class="h-px flex-1 bg-border-subtle" />
          </div>

          {samples.length > 0 && (
            <Button
              type="button"
              onClick={() => resetMagicWand(activeId || "")}
              class="gap-1 text-xs"
              variant="soft"
              color="destructive"
            >
              <RotateCcwIcon class="size-3" />
              <span>Limpiar</span>
            </Button>
          )}
        </div>

        {samples.length === 0 ? (
          <div class="p-3 rounded-xl bg-card/40 border border-dashed border-white/10 text-center space-y-1">
            <p class="text-xs font-mono text-editorial/70">
              Sin colores muestreados
            </p>
            <p class="text-[10px] font-body text-editorial/50">
              Usa el gotero sobre el fondo para seleccionarlo.
            </p>
          </div>
        ) : (
          <div class="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto custom-scrollbar p-1 rounded-lg bg-card/30 border border-white/5">
            {samples.map((s, idx) => (
              <div
                key={idx}
                class="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-mono text-editorial"
              >
                <span
                  class="size-3.5 rounded-full shrink-0 shadow-xs"
                  style={{ backgroundColor: s.hex }}
                />
                <span>{s.hex.toUpperCase()}</span>

                <Button
                  type="button"
                  onClick={() => removeColorSample(idx, activeId || "")}
                  color="destructive"
                  variant="ghost"
                  class="rounded-full p-0.5"
                  title="Eliminar muestra"
                >
                  <XIcon class="size-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* INVERTIR SELECCIÓN */}
      <div class="pt-1">
        <button
          type="button"
          onClick={() => toggleMagicInvert(activeId)}
          class={cn(
            "w-full py-2 px-2.5 rounded-xl border text-[11px] font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
            invert
              ? "bg-primary/20 border-primary/40 text-primary"
              : "bg-card border-white/10 text-editorial/70 hover:text-editorial"
          )}
        >
          <RepeatIcon class="size-3.5" />
          <span>{invert ? "Invertido (Eliminando sujeto)" : "Invertir selección"}</span>
        </button>
      </div>
    </div>
  );
}

export default BgRemovalManualControls;
