import { Slider } from "../../../ui/Slider";
import { Toggle } from "../../../ui/Toggle";
import { Accordion } from "../../../ui/Accordion";
import { Select } from "../../../ui/Select";
import { updateAvifOption } from "../../../../lib/stores/index";
import type { AvifFormatOptions } from "../../../../types";
import { Settings2Icon } from "lucide-preact";
import { cn } from "../../../../lib/utils";

interface Props {
  avif: AvifFormatOptions;
  hasAlpha: boolean;
}

export function AvifControls({ avif, hasAlpha }: Props) {
  return (
    <div class="space-y-3.5">
      <div class="space-y-3 p-3.5 rounded-xl bg-white/3 border border-white/8">
        <Toggle
          label="Sin Pérdida"
          checked={avif.lossless}
          onChange={(v) => updateAvifOption("lossless", v)}
        />
        <div
          class={cn(
            avif.lossless && "opacity-35 pointer-events-none"
          )}
        >
          <Slider
            label="Calidad"
            value={avif.quality}
            min={1}
            max={100}
            unit="%"
            onChange={(v) => updateAvifOption("quality", v)}
          />
        </div>
        <Slider
          label="Velocidad"
          value={avif.speed}
          min={0}
          max={10}
          onChange={(v) => updateAvifOption("speed", v)}
        />
      </div>

      <Accordion title="Opciones Avanzadas" icon={Settings2Icon}>
        <Select
          label="Submuestreo Croma"
          value={avif.subsample}
          onChange={(val) => updateAvifOption("subsample", Number(val))}
          options={[
            { value: 0, label: "0 — 4:0:0 (Escala de Grises)" },
            { value: 1, label: "1 — 4:2:0 (Estándar Web)" },
            { value: 2, label: "2 — 4:2:2 (Calidad Media)" },
            { value: 3, label: "3 — 4:4:4 (Máxima Fidelidad)" },
          ]}
          variant="outline"
          size="sm"
        />

        <Slider
          label="Reducción de Ruido"
          value={avif.denoiseLevel}
          min={0}
          max={50}
          onChange={(v) => updateAvifOption("denoiseLevel", v)}
        />

        <Slider
          label="Nitidez de Filtro"
          value={avif.sharpness}
          min={0}
          max={7}
          onChange={(v) => updateAvifOption("sharpness", v)}
        />

        <Select
          label="Objetivo"
          value={avif.tune}
          onChange={(val) => updateAvifOption("tune", val as any)}
          options={[
            { value: "auto", label: "auto — Automático" },
            { value: "ssim", label: "ssim — Estructural (SSIM)" },
            { value: "psnr", label: "psnr — Señal/Ruido (PSNR)" },
          ]}
          variant="outline"
          size="sm"
        />

        <Toggle
          label="YUV Precisión"
          checked={avif.enableSharpYUV}
          onChange={(v) => updateAvifOption("enableSharpYUV", v)}
        />

        {hasAlpha && !avif.lossless && (
          <Slider
            label="Calidad Alfa "
            value={avif.qualityAlpha}
            min={-1}
            max={100}
            onChange={(v) => updateAvifOption("qualityAlpha", v)}
          />
        )}

        <Select
          label="Profundidad de Bits"
          value={avif.bitDepth}
          onChange={(val) => updateAvifOption("bitDepth", Number(val))}
          options={[
            { value: 8, label: "8 bits (Estándar SDR)" },
            { value: 10, label: "10 bits (HDR)" },
            { value: 12, label: "12 bits (Cine HDR)" },
          ]}
          variant="outline"
          size="sm"
        />
      </Accordion>
    </div>
  );
}
