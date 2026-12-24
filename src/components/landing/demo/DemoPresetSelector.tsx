import { ArrowUpRightIcon } from "lucide-preact";
import { cn } from "../../../lib/utils";
import { Button } from "../../ui/Button";
import type { DemoPreset } from "../CompressorDemoInteractive";

interface DemoPresetSelectorProps {
  presets: DemoPreset[];
  activeId: string;
  onSelect: (id: string) => void;
  onPrefetch?: (id: string) => void;
}

export function DemoPresetSelector({
  presets,
  activeId,
  onSelect,
  onPrefetch,
}: DemoPresetSelectorProps) {
  return (
    <div class="space-y-2.5">
      <span class="text-xs font-mono text-editorial/60">
        Selecciona una muestra:
      </span>

      <div class="grid grid-cols-3 sm:grid-cols-4 gap-3 max-w-2xl">
        {presets.map((preset) => {
          const isActive = activeId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelect(preset.id)}
              onPointerEnter={() => onPrefetch?.(preset.id)}
              onFocus={() => onPrefetch?.(preset.id)}
              class={cn(
                "group relative isolate h-20 rounded-lg sm:rounded-xl overflow-hidden text-left transition-all duration-200 cursor-pointer border",
                isActive
                  ? "border-primary ring-2 ring-primary/30"
                  : "border-editorial/0 hover:border-editorial/15"
              )}
            >
              <img
                src={preset.optimizedSrc}
                alt=""
                aria-hidden="true"
                class={cn(
                  "block w-full h-full object-cover transition-all duration-200",
                  isActive
                    ? "grayscale-0 opacity-100 scale-105"
                    : "grayscale-60 opacity-75 group-hover:grayscale-0 group-hover:opacity-100 group-hover:scale-105"
                )}
                loading="lazy"
                decoding="async"
              />
              <div class="absolute -inset-x-px -bottom-px px-2.5 py-1.5 bg-obsidian/70 backdrop-blur-sm">
                <span class="block text-xs font-medium text-editorial truncate">
                  {preset.label}
                </span>
              </div>
            </button>
          );
        })}

        {/* Acceso directo al cargador del Hero usando Button (variante fill + <a> nativo) */}
        <Button
          variant="fill"
          color="primary"
          fillDirection="up"
          href="#hero-upload-card"
          class="h-20 rounded-xl! border-dashed! font-semibold hidden sm:flex "
        >
          <span class="flex flex-col items-center gap-1">
            <ArrowUpRightIcon class="size-4" />
            <span class="text-xs">Sube la tuya</span>
          </span>
        </Button>
      </div>
    </div>
  );
}
