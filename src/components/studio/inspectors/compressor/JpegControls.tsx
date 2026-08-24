import { Slider } from "../../../ui/Slider";
import { Toggle } from "../../../ui/Toggle";
import { Accordion } from "../../../ui/Accordion";
import { Select } from "../../../ui/Select";
import { updateJpegOption } from "../../../../lib/stores/index";
import type { JpegFormatOptions } from "../../../../types";
import { Settings2Icon } from "lucide-preact";

interface Props {
  jpeg: JpegFormatOptions;
}

export function JpegControls({ jpeg }: Props) {
  return (
    <div class="space-y-3.5">
      <div class="space-y-3 p-3.5 rounded-xl bg-white/3 border border-white/8">
        <Slider
          label="Calidad"
          value={jpeg.quality}
          min={1}
          max={100}
          unit="%"
          onChange={(v) => updateJpegOption("quality", v)}
        />
        <Toggle
          label="JPEG Progresivo"
          checked={jpeg.progressive}
          onChange={(v) => updateJpegOption("progressive", v)}
        />
      </div>

      <Accordion title="Opciones Avanzadas" icon={Settings2Icon}>
        <Select
          label="Submuestreo Croma"
          value={jpeg.chroma_subsample}
          onChange={(val) => updateJpegOption("chroma_subsample", Number(val))}
          options={[
            { value: 1, label: "1 — 4:4:4 (Sin submuestreo)" },
            { value: 2, label: "2 — 4:2:0 (Estándar Web)" },
            { value: 4, label: "4 — 4:1:1 (Agresivo)" },
          ]}
          variant="outline"
          size="sm"
        />

        <Select
          label="Espacio de Color"
          value={jpeg.color_space}
          onChange={(val) => updateJpegOption("color_space", Number(val))}
          options={[
            { value: 1, label: "1 — Escala de grises" },
            { value: 2, label: "2 — RGB" },
            { value: 3, label: "3 — YCbCr (Recomendado)" },
          ]}
          variant="outline"
          size="sm"
        />

        <Select
          label="Tabla de Cuantización"
          value={jpeg.quant_table}
          onChange={(val) => updateJpegOption("quant_table", Number(val))}
          options={[
            { value: 0, label: "0 — Estándar JPEG" },
            { value: 2, label: "2 — Klein / Perceptual" },
            { value: 3, label: "3 — MozJPEG Default" },
          ]}
          variant="outline"
          size="sm"
        />

        <Toggle
          label="Trellis Multipasa"
          checked={jpeg.trellis_multipass}
          onChange={(v) => updateJpegOption("trellis_multipass", v)}
        />

        <Toggle
          label="Compatibilidad Baseline"
          checked={jpeg.baseline}
          onChange={(v) => updateJpegOption("baseline", v)}
        />

        <Toggle
          label="Calidad Croma Separada"
          checked={jpeg.separate_chroma_quality}
          onChange={(v) => updateJpegOption("separate_chroma_quality", v)}
        />

        {jpeg.separate_chroma_quality && (
          <Slider
            label="Calidad de Croma"
            value={jpeg.chroma_quality}
            min={1}
            max={100}
            unit="%"
            onChange={(v) => updateJpegOption("chroma_quality", v)}
          />
        )}
      </Accordion>
    </div>
  );
}
