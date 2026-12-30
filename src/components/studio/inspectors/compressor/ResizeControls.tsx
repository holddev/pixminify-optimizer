import { Toggle } from "../../../ui/Toggle";
import { Select } from "../../../ui/Select";
import { Input } from "../../../ui/Input";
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
  onBlur: () => void;
  onToggleAspectRatio: () => void;
  onPresetScale: (fraction: number) => void;
}

export function ResizeControls({
  resize,
  localWidth,
  localHeight,
  onWidthChange,
  onHeightChange,
  onBlur,
  onToggleAspectRatio,
  onPresetScale,
}: Props) {
  return (
    <div class="glass-inspector-section space-y-3 ">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <Maximize2Icon class="size-3.5 text-primary" />
          <span class="text-xs font-medium text-editorial">Dimensiones</span>
        </div>
        <Toggle
          label=""
          checked={resize.enabled}
          onChange={(v) => updateResizeOption("enabled", v)}
        />
      </div>

      {resize.enabled && (
        <div class="space-y-3 pt-2.5 border-t border-border-subtle">
          {/* Width & Height + Aspect Ratio Lock */}
          <div class="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <Input
              label="Ancho (px)"
              type="number"
              min={1}
              max={10000}
              value={localWidth}
              onInput={(e) => onWidthChange((e.target as HTMLInputElement).value)}
              onBlur={onBlur}
              sizeVariant="sm"
            />

            <button
              type="button"
              title={
                resize.maintainAspectRatio
                  ? "Proporción bloqueada"
                  : "Proporción libre"
              }
              onClick={onToggleAspectRatio}
              class={cn(
                "p-2 mb-0.5 rounded-lg border text-xs transition-all cursor-pointer",
                resize.maintainAspectRatio
                  ? "bg-primary/15 border-primary/30 text-primary"
                  : "bg-card/40 border-white/10 text-editorial/60 hover:text-editorial"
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
              onBlur={onBlur}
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
              <button
                key={preset.label}
                type="button"
                onClick={() => onPresetScale(preset.val)}
                class="w-full rounded-lg text-xs font-mono font-medium py-1 px-1.5 bg-card/80 border border-white/10 text-editorial hover:text-text-primary hover:border-primary/40 hover:bg-primary/10 transition-all cursor-pointer shadow-sm active:scale-95"
              >
                {preset.label}
              </button>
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
      )
      }
    </div >
  );
}
