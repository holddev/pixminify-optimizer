import { Slider } from "../../../ui/Slider";
import { Toggle } from "../../../ui/Toggle";
import { Accordion } from "../../../ui/Accordion";
import { Select } from "../../../ui/Select";
import { updateWebpOption } from "../../../../lib/stores/index";
import type { WebpFormatOptions } from "../../../../types";
import { Settings2Icon } from "lucide-preact";
import { cn } from "../../../../lib/utils";

interface Props {
  webp: WebpFormatOptions;
  hasAlpha: boolean;
}

export function WebpControls({ webp, hasAlpha }: Props) {
  return (
    <div class="space-y-3.5">
      <div class="space-y-3 p-3.5 rounded-xl bg-white/3 border border-white/8">
        <Toggle
          label="Sin Pérdida"
          checked={webp.lossless}
          onChange={(v) => updateWebpOption("lossless", v)}
        />
        <div
          class={cn(
            webp.lossless && "opacity-35 pointer-events-none"
          )}
        >
          <Slider
            label="Calidad"
            value={webp.quality}
            min={1}
            max={100}
            unit="%"
            onChange={(v) => updateWebpOption("quality", v)}
          />
        </div>
        <Slider
          label="Esfuerzo de Compresión"
          value={webp.method}
          min={0}
          max={6}
          onChange={(v) => updateWebpOption("method", v)}
        />
      </div>

      <Accordion title="Opciones Avanzadas" icon={Settings2Icon}>
        {!webp.lossless && (
          <>
            <Slider
              label="Casi sin pérdida"
              value={webp.near_lossless}
              min={0}
              max={100}
              onChange={(v) => updateWebpOption("near_lossless", v)}
            />
            <Slider
              label="Filtro"
              value={webp.filter_strength}
              min={0}
              max={100}
              onChange={(v) => updateWebpOption("filter_strength", v)}
            />
            <div class="space-y-1.5">
              <label class="text-[10px] font-mono text-slate-400">
                Tamaño Objetivo KB
              </label>
              <input
                type="number"
                min={0}
                value={webp.target_size}
                onInput={(e) =>
                  updateWebpOption(
                    "target_size",
                    Math.max(0, Number((e.target as HTMLInputElement).value) || 0)
                  )
                }
                class="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-slate-200 font-mono focus:border-emerald-500/40 focus:outline-none"
              />
            </div>
          </>
        )}

        <Toggle
          label="YUV Precisión"
          checked={webp.use_sharp_yuv}
          onChange={(v) => updateWebpOption("use_sharp_yuv", v)}
        />

        <Toggle
          label="RGB exacto"
          checked={webp.exact}
          onChange={(v) => updateWebpOption("exact", v)}
        />

        {hasAlpha && (
          <Slider
            label="Calidad Alfa"
            value={webp.alpha_quality}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => updateWebpOption("alpha_quality", v)}
          />
        )}

        {webp.lossless && (
          <Select
            label="Pista de Contenido"
            value={webp.image_hint}
            onChange={(val) => updateWebpOption("image_hint", Number(val))}
            options={[
              { value: 0, label: "0 — Default" },
              { value: 1, label: "1 — Picture (Dibujos / Gráficos)" },
              { value: 2, label: "2 — Photo (Fotografía)" },
              { value: 3, label: "3 — Graph (Diagramas / Texto)" },
            ]}
            variant="outline"
            size="sm"
          />
        )}
      </Accordion>
    </div>
  );
}
