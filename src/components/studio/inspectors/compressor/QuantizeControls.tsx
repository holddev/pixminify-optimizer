import { Toggle } from "../../../ui/Toggle";
import { Slider } from "../../../ui/Slider";
import { updateQuantizeOption } from "../../../../lib/stores/index";
import type { QuantizeOptions } from "../../../../types";
import { PaletteIcon } from "lucide-preact";

interface Props {
  quantize: QuantizeOptions;
}

export function QuantizeControls({ quantize }: Props) {
  return (
    <div class="glass-inspector-section space-y-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <PaletteIcon class="size-3.5 text-primary" />
          <span class="text-xs font-medium text-text-primary">Reducir Paleta</span>
        </div>
        <Toggle
          label=""
          checked={quantize.enabled}
          onChange={(v) => updateQuantizeOption("enabled", v)}
        />
      </div>

      {quantize.enabled && (
        <div class="space-y-3 pt-2.5 border-t border-border-subtle">
          <Slider
            label="Máximo de Colores"
            value={quantize.maxColors}
            min={2}
            max={256}
            step={1}
            onChange={(v) => updateQuantizeOption("maxColors", v)}
          />

          <Slider
            label="Nivel de Tramado"
            value={quantize.dither}
            min={0}
            max={1}
            step={0.05}
            onChange={(v) => updateQuantizeOption("dither", v)}
          />

          <Slider
            label="Búsqueda Rápida (zx)"
            value={quantize.zx}
            min={0}
            max={10}
            step={1}
            onChange={(v) => updateQuantizeOption("zx", v)}
          />
        </div>
      )}
    </div>
  );
}
