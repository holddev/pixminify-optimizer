import { useRef } from "preact/hooks";
import {
  watermarkLogo,
  setWatermarkLogoFile,
  clearWatermarkLogo,
  updateWatermarkLogo,
} from "../../../../lib/stores/cropWatermarkStore";
import Button from "../../../ui/Button";
import { Slider } from "../../../ui/Slider";
import { UploadIcon, Trash2Icon, ImageUpIcon } from "lucide-preact";

export function WatermarkLogoSection() {
  const cfg = watermarkLogo.value;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: Event) => {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      setWatermarkLogoFile(input.files[0]);
    }
    input.value = "";
  };

  return (
    <div class="space-y-3.5">
      {/* 1. CARGA O PREVIEW DEL LOGO */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/svg+xml,image/webp"
        class="hidden"
        onChange={handleFileChange}
      />

      {cfg.dataUrl ? (
        <div class="p-1.5 rounded-lg bg-card/50 border border-white/10 flex items-center justify-between gap-2">
          <div class="flex items-center gap-1 min-w-0">
            <div class="size-10 rounded-lg bg-obsidian border border-white/10 p-1 flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src={cfg.dataUrl}
                alt="Logo Watermark"
                class="max-w-full max-h-full object-contain"
              />
            </div>
            <div class="min-w-0">
              <p class="text-xs font-mono font-medium text-editorial truncate">
                {cfg.name || "Logo Cargado"}
              </p>
              <p class="text-[9px] font-mono text-editorial/50">{cfg.file?.type}</p>
            </div>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <Button
              variant="soft"
              color="editorial"
              class="text-xs p-1.5"
              onClick={() => fileInputRef.current?.click()}
              title="Cambiar logo"
            >
              <UploadIcon class="size-3.5" />
            </Button>
            <Button
              variant="soft"
              color="destructive"
              class="text-xs p-1.5"
              onClick={clearWatermarkLogo}
              title="Quitar logo"
            >
              <Trash2Icon class="size-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          class="w-full p-4 rounded-xl border border-dashed border-white/15 bg-card/30 hover:bg-card/50 hover:border-primary/50 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer group text-center"
        >
          <ImageUpIcon class="size-4 text-primary transition-transform group-hover:-translate-y-0.5" />
          <div class="space-y-0.5">
            <span class="text-xs font-mono font-bold text-editorial/90 group-hover:text-primary transition-colors block">
              Subir Logo / Firma
            </span>
            <span class="text-[9px] font-mono text-editorial/60 block">
              PNG transparente, SVG o WebP
            </span>
          </div>
        </button>
      )}

      {/* 2. ESCALA DEL LOGO */}
      <Slider
        label="Tamaño del Logo"
        value={cfg.scale}
        min={5}
        max={80}
        step={1}
        unit="%"
        onChange={(val) => updateWatermarkLogo({ scale: val })}
        color="emerald"
      />

      {/* 3. ROTACIÓN DEL LOGO */}
      <Slider
        label="Rotación del Logo"
        value={cfg.rotation}
        min={-180}
        max={180}
        step={5}
        unit="°"
        onChange={(val) => updateWatermarkLogo({ rotation: val })}
        color="emerald"
      />
    </div>
  );
}
