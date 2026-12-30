import {
  faviconAppearance,
  updateFaviconAppearance,
} from "../../../../lib/stores/faviconStore";
import { Slider } from "../../../ui/Slider";
import { Toggle } from "../../../ui/Toggle";
import Button from "../../../ui/Button";
import { Wand2Icon } from "lucide-preact";
import { cn } from "../../../../lib/utils";

interface FaviconAppearanceControlsProps {
  onAutoDetectColor: () => void;
}

const PRESET_COLORS = [
  { name: "Transparente", hex: "transparent" },
  { name: "Blanco", hex: "#ffffff" },
  { name: "Negro", hex: "#000000" },
  { name: "Obsidian", hex: "#0d1117" },
  { name: "Esmeralda", hex: "#3dbb9a" },
  { name: "Azul Púrpura", hex: "#6366f1" },
];


export function FaviconAppearanceControls({
  onAutoDetectColor,
}: FaviconAppearanceControlsProps) {
  const cfg = faviconAppearance.value;

  return (
    <div class="space-y-4">
      {/* ── 1. FONDO Y COLOR ── */}
      <div class="space-y-3">
        <Toggle
          label="Relleno de Fondo Sólido"
          checked={cfg.hasBackground}
          onChange={(val) => updateFaviconAppearance({ hasBackground: val })}
        />

        {cfg.hasBackground && (
          <div class="space-y-2.5 pt-1">
            <div class="flex items-center justify-between">
              <label class="text-[10px] font-mono text-editorial/80 block">
                Color de Fondo
              </label>
              <Button
                variant="ghost"
                color="primary"
                class="text-[10px] font-mono gap-1 py-0.5 px-2 h-auto"
                onClick={onAutoDetectColor}
                title="Detectar el color dominante de los bordes de la imagen"
              >
                <Wand2Icon class="size-3" />
                <span>Autodetectar</span>
              </Button>
            </div>

            <div class="flex items-center gap-2">
              {/* Native Color Input */}
              <label
                class="relative size-7 rounded-sm border border-white/20 shrink-0 cursor-pointer overflow-hidden shadow-sm"
                style={{ backgroundColor: cfg.backgroundColor }}
                title="Seleccionar color personalizado"
              >
                <input
                  type="color"
                  value={cfg.backgroundColor}
                  onInput={(e) =>
                    updateFaviconAppearance({
                      backgroundColor: (e.target as HTMLInputElement).value,
                    })
                  }
                  class="opacity-0 absolute inset-0 cursor-pointer"
                />
              </label>

              {/* Swatches */}
              <div class="flex-1 flex items-center justify-between gap-1 bg-card/60 p-1 rounded-sm border border-white/5">
                {PRESET_COLORS.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => {
                      if (swatch.hex === "transparent") {
                        updateFaviconAppearance({ hasBackground: false });
                      } else {
                        updateFaviconAppearance({
                          hasBackground: true,
                          backgroundColor: swatch.hex,
                        });
                      }
                    }}
                    class={cn(
                      "size-5 rounded-sm border transition-transform cursor-pointer",
                      cfg.backgroundColor.toLowerCase() === swatch.hex.toLowerCase() &&
                        cfg.hasBackground
                        ? "scale-110 border-primary ring-1 ring-primary shadow-sm"
                        : "border-white/10 hover:scale-105"
                    )}
                    style={{
                      backgroundColor:
                        swatch.hex === "transparent" ? "#1e293b" : swatch.hex,
                    }}
                    title={swatch.name}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── 2. MARGEN SEGURO / PADDING ── */}
      <Slider
        label="Margen Seguro (Padding Interior)"
        value={cfg.padding}
        min={0}
        max={35}
        step={1}
        unit="%"
        onChange={(val) => updateFaviconAppearance({ padding: val })}
        color="emerald"
      />

      {/* ── 3. RADIO DE ESQUINAS (ROUNDED SLIDER) ── */}
      <Slider
        label="Redondeo de Esquinas (Border Radius)"
        value={cfg.cornerRadius}
        min={0}
        max={50}
        step={1}
        unit="%"
        onChange={(val) => updateFaviconAppearance({ cornerRadius: val })}
        color="emerald"
      />
    </div>
  );
}
