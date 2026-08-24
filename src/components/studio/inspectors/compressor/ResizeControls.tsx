import { Toggle } from "../../../ui/Toggle";
import { Select } from "../../../ui/Select";
import { Input } from "../../../ui/Input";
import { Button } from "../../../ui/Button";
import { updateResizeOption } from "../../../../lib/stores/index";
import type { ResizeOptions } from "../../../../types";
import { Maximize2Icon, Link2Icon, UnlinkIcon } from "lucide-preact";
import { cn } from "../../../../lib/utils";

interface Props {
  resize: ResizeOptions;
  localWidth: number | string;
  localHeight: number | string;
  onWidthChange: (val: string) => void;
  onHeightChange: (val: string) => void;
  onPresetScale: (fraction: number) => void;
}

export function ResizeControls({
  resize,
  localWidth,
  localHeight,
  onWidthChange,
  onHeightChange,
  onPresetScale,
}: Props) {
  return (
    <div class="rounded-xl bg-white/3 border border-white/8 p-3.5 space-y-3 transition-colors hover:border-white/12">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <Maximize2Icon class="size-3.5 text-emerald-400/90" />
          <span class="text-xs font-medium text-slate-200">Dimensiones</span>
        </div>
        <Toggle
          label=""
          checked={resize.enabled}
          onChange={(v) => updateResizeOption("enabled", v)}
        />
      </div>

      {resize.enabled && (
        <div class="space-y-3 pt-2.5 border-t border-white/6">
          {/* Width & Height + Aspect Ratio Lock */}
          <div class="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <Input
              label="Ancho (px)"
              type="number"
              min={1}
              max={10000}
              value={localWidth}
              onInput={(e) => onWidthChange((e.target as HTMLInputElement).value)}
              sizeVariant="sm"
            />

            <button
              type="button"
              title={
                resize.maintainAspectRatio
                  ? "Proporción bloqueada"
                  : "Proporción libre"
              }
              onClick={() =>
                updateResizeOption("maintainAspectRatio", !resize.maintainAspectRatio)
              }
              class={cn(
                "p-2 mb-0.5 rounded-lg border text-xs transition-all cursor-pointer",
                resize.maintainAspectRatio
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                  : "bg-white/4 border-white/8 text-slate-500 hover:text-slate-300"
              )}
            >
              {resize.maintainAspectRatio ? (
                <Link2Icon class="size-3.5" />
              ) : (
                <UnlinkIcon class="size-3.5" />
              )}
            </button>

            <Input
              label="Alto (px)"
              type="number"
              min={1}
              max={10000}
              value={localHeight}
              onInput={(e) => onHeightChange((e.target as HTMLInputElement).value)}
              sizeVariant="sm"
            />
          </div>

          {/* Scale Presets */}
          <div class="flex items-center gap-1.5">
            {[
              { label: "25%", val: 0.25 },
              { label: "50%", val: 0.5 },
              { label: "75%", val: 0.75 },
              { label: "100%", val: 1.0 },
            ].map((preset) => (
              <Button
                key={preset.label}
                type="button"
                variant="subtle"
                size="xs"
                onClick={() => onPresetScale(preset.val)}
                class="flex-1"
              >
                {preset.label}
              </Button>
            ))}
          </div>

          {/* Algorithm & Fit Method */}
          <div class="grid grid-cols-2 gap-2 pt-1">
            <Select
              label="Algoritmo"
              value={resize.method}
              onChange={(val) => updateResizeOption("method", val as any)}
              options={[
                { value: "lanczos3", label: "Lanczos3 (Nítido)" },
                { value: "catrom", label: "Catmull-Rom" },
                { value: "mitchell", label: "Mitchell" },
                { value: "triangle", label: "Bilineal" },
                { value: "nearest", label: "Nearest (Pixel)" },
              ]}
              variant="outline"
              size="sm"
            />

            <Select
              label="Ajuste"
              value={resize.fitMethod}
              onChange={(val) => updateResizeOption("fitMethod", val as any)}
              options={[
                { value: "stretch", label: "Estirar" },
                { value: "contain", label: "Contener" },
              ]}
              variant="outline"
              size="sm"
            />
          </div>
        </div>
      )}
    </div>
  );
}
