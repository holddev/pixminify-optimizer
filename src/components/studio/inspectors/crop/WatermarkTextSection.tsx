import {
  watermarkText,
  updateWatermarkText,
} from "../../../../lib/stores/cropWatermarkStore";
import { Input } from "../../../ui/Input";
import { Select } from "../../../ui/Select";
import { Slider } from "../../../ui/Slider";
import { Toggle } from "../../../ui/Toggle";
import { cn } from "../../../../lib/utils";

const FONT_OPTIONS = [
  {
    value: "'DM Sans Variable', 'DM Sans', system-ui, sans-serif",
    label: "DM Sans (Moderna y Neutra)",
  },
  {
    value: "'Montserrat Variable', 'Montserrat', system-ui, sans-serif",
    label: "Montserrat (Geométrica Impactante)",
  },
  {
    value: "ui-monospace, 'Cascadia Code', Menlo, monospace",
    label: "Monoespaciada (Técnica)",
  },
  {
    value: "Georgia, 'Times New Roman', serif",
    label: "Georgia (Editorial Clásica)",
  },
  {
    value: "Impact, 'Arial Black', sans-serif",
    label: "Impact (Audaz / Titulares)",
  },
  {
    value: "'Brush Script MT', 'Segoe Script', cursive",
    label: "Script (Firma Manuscrita)",
  },
];

const COLOR_SWATCHES = [
  { name: "Blanco", hex: "#ffffff" },
  { name: "Negro", hex: "#000000" },
  { name: "Esmeralda", hex: "#3dbb9a" },
  { name: "Dorado", hex: "#f59e0b" },
  { name: "Coral", hex: "#f43f5e" },
  { name: "Cian", hex: "#06b6d4" },
];

export function WatermarkTextSection() {
  const cfg = watermarkText.value;

  return (
    <div class="space-y-3.5">
      {/* 1. INPUT DE TEXTO */}
      <Input
        label="Texto de la Marca"
        value={cfg.text}
        onInput={(e) =>
          updateWatermarkText({ text: (e.target as HTMLInputElement).value })
        }
        placeholder={`ej: © PixMinify`}
        sizeVariant="sm"
      />

      {/* 2. CATÁLOGO DE FUENTES */}
      <Select
        label="Tipografía"
        value={cfg.fontFamily}
        onChange={(val) => updateWatermarkText({ fontFamily: val })}
        options={FONT_OPTIONS}
        size="sm"
      />

      {/* 3. TAMAÑO DE FUENTE */}
      <Slider
        label="Tamaño de Fuente"
        value={cfg.fontSize}
        min={12}
        max={120}
        step={1}
        unit="px"
        onChange={(val) => updateWatermarkText({ fontSize: val })}
        color="emerald"
      />

      {/* 4. COLOR Y PALETA RÁPIDA */}
      <div class="space-y-1.5">
        <label class="text-[10px] font-mono text-editorial/80 block">
          Color del Texto
        </label>

        <div class="flex items-center gap-2">
          {/* Native Color Picker Circle */}
          <label
            class="relative size-7 rounded-sm border border-white/20 shrink-0 cursor-pointer overflow-hidden shadow-sm"
            style={{ backgroundColor: cfg.color }}
            title="Seleccionar color personalizado"
          >
            <input
              type="color"
              value={cfg.color}
              onInput={(e) =>
                updateWatermarkText({ color: (e.target as HTMLInputElement).value })
              }
              class="opacity-0 absolute inset-0 cursor-pointer"
            />
          </label>

          {/* Preset Swatches */}
          <div class="flex-1 flex items-center justify-between gap-1 bg-card/40 p-1 rounded-sm border border-white/5">
            {COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                onClick={() => updateWatermarkText({ color: swatch.hex })}
                class={cn(
                  "size-5 rounded-sm border transition-transform cursor-pointer",
                  cfg.color.toLowerCase() === swatch.hex.toLowerCase()
                    ? "scale-110 border-primary ring-1 ring-primary shadow-sm"
                    : "border-white/10 hover:scale-105"
                )}
                style={{ backgroundColor: swatch.hex }}
                title={swatch.name}
              />
            ))}
          </div>
        </div>
      </div>

      {/* 5. TOGGLES DE CONTRASTE Y LEGIBILIDAD */}
      <div class="p-2.5 rounded-lg bg-card/30 border border-white/5 space-y-2">
        <Toggle
          label="Sombra Suave"
          checked={cfg.hasShadow}
          onChange={(val) => updateWatermarkText({ hasShadow: val })}
        />
        <Toggle
          label="Contorno de Alto Contraste"
          checked={cfg.hasOutline}
          onChange={(val) => updateWatermarkText({ hasOutline: val })}
        />
      </div>

      {/* 6. ROTACIÓN DE TEXTO */}
      <Slider
        label="Rotación del Texto"
        value={cfg.rotation}
        min={-180}
        max={180}
        step={5}
        unit="°"
        onChange={(val) => updateWatermarkText({ rotation: val })}
        color="emerald"
      />
    </div>
  );
}
