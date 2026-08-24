import { Slider } from "../../../ui/Slider";
import { Toggle } from "../../../ui/Toggle";
import { updatePngOption } from "../../../../lib/stores/index";
import type { PngOxipngFormatOptions } from "../../../../types";
import { InfoIcon } from "lucide-preact";

interface Props {
  png: PngOxipngFormatOptions;
  hasAlpha: boolean;
}

export function OxipngControls({ png, hasAlpha }: Props) {
  return (
    <div class="space-y-3.5">
      <div class="space-y-3 p-3.5 rounded-xl bg-white/3 border border-white/8">
        <Slider
          label="Nivel de Esfuerzo"
          value={png.level}
          min={1}
          max={6}
          onChange={(v) => updatePngOption("level", v)}
        />
        {hasAlpha && (
          <Toggle
            label="Optimizar Píxeles Alfa"
            checked={png.optimiseAlpha}
            onChange={(v) => updatePngOption("optimiseAlpha", v)}
          />
        )}
        <Toggle
          label="Entrelazado"
          checked={png.interlace}
          onChange={(v) => updatePngOption("interlace", v)}
        />
        {png.interlace && (
          <div class="flex items-center gap-1.5 text-[9px] text-amber-400/80 font-mono mt-1 bg-amber-500/8 p-1.5 rounded border border-amber-500/15">
            <InfoIcon class="size-3 shrink-0" />
            <span>
              Aumenta el tamaño final para mejorar la carga progresiva.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
