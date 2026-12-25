import { Select } from "../../ui/Select";
import {
  compressorSettings,
  updateOutputFormat,
  selectedImageId,
} from "../../../lib/stores/index";
import type { OutputFormat } from "../../../types";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import { useImageResize } from "../../../hooks/useImageResize";
import { ResizeControls } from "./compressor/ResizeControls";
import { QuantizeControls } from "./compressor/QuantizeControls";
import { JpegControls } from "./compressor/JpegControls";
import { WebpControls } from "./compressor/WebpControls";
import { AvifControls } from "./compressor/AvifControls";
import { OxipngControls } from "./compressor/OxipngControls";
import { DatabaseIcon, SlidersHorizontalIcon } from "lucide-preact";
import { cn } from "../../../lib/utils";

const FORMAT_OPTIONS: { value: OutputFormat; label: string }[] = [
  { value: "original", label: "Original (Sin Cambios)" },
  { value: "webp", label: "WEBP (Recomendado Web)" },
  { value: "avif", label: "AVIF (Alta Eficiencia)" },
  { value: "jpg", label: "JPEG (MozJPEG)" },
  { value: "png", label: "PNG (Standard 8-bit)" },
  { value: "oxipng", label: "PNG (OxiPNG Optimizado)" },
];

export function CompressorInspector() {
  const settings = compressorSettings.value;
  const activeId = selectedImageId.value;
  const images = uploadedImages.value;
  const selectedImage =
    images.find((img) => img.id === activeId) || images[0] || null;

  // hook for handling image dimensions, aspect ratio and scale
  const {
    localWidth,
    localHeight,
    handleWidthChange,
    handleHeightChange,
    handleBlur,
    handleToggleAspectRatio,
    handlePresetScale,
  } = useImageResize({
    previewUrl: selectedImage?.previewUrl,
    imageId: selectedImage?.id,
    naturalWidth: selectedImage?.naturalWidth,
    naturalHeight: selectedImage?.naturalHeight,
    resizeSettings: settings.resize,
  });

  const hasAlpha = Boolean(
    selectedImage &&
    ["image/png", "image/webp", "image/avif", "image/svg+xml"].includes(
      selectedImage.type.toLowerCase()
    )
  );

  return (
    <div class="flex flex-col h-full min-h-0 overflow-hidden p-1">
      {/* SCROLLABLE INSPECTOR BODY */}
      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 custom-scrollbar space-y-4 touch-pan-y">

        {/* EMPTY STATE */}
        {!selectedImage && (
          <div class="p-3 rounded-xl bg-card border border-white/5 flex items-center gap-2.5 text-editorial/70 select-none">
            <SlidersHorizontalIcon class="size-4 text-editorial/40 shrink-0" />
            <p class="text-xs font-mono leading-relaxed">
              Carga una imagen para personalizar los ajustes de compresión.
            </p>
          </div>
        )}

        <div class={cn("space-y-4 transition-all duration-200", !selectedImage && "opacity-35 pointer-events-none select-none")}>
          {/* SECTION: PREPROCESSING & RESIZE */}
          <div class="space-y-2.5">
            <div class="flex items-center gap-2 px-0.5">
              <span class="text-[10px] font-mono font-medium uppercase tracking-widest text-editorial">
                Preprocesado & Tamaño
              </span>
              <div class="h-px flex-1 bg-editorial/15" />
            </div>

            {/* RESIZE */}
            <ResizeControls
              resize={settings.resize}
              localWidth={localWidth}
              localHeight={localHeight}
              onWidthChange={handleWidthChange}
              onHeightChange={handleHeightChange}
              onBlur={handleBlur}
              onToggleAspectRatio={handleToggleAspectRatio}
              onPresetScale={handlePresetScale}
            />

            {/* QUANTIZE */}
            <QuantizeControls quantize={settings.quantize} />
          </div>

          {/* SECTION: FORMAT & COMPRESSION*/}
          <div class="space-y-2.5 pt-1 pb-8">
            {/* Section Divider */}
            <div class="flex items-center gap-2 px-0.5">
              <span class="text-[10px] font-mono font-medium uppercase tracking-widest text-editorial">
                Formato & Compresión
              </span>
              <div class="h-px flex-1 bg-editorial/15" />
            </div>

            {/* Format Selector */}
            <Select
              value={settings.format}
              onChange={(val) => updateOutputFormat(val as OutputFormat)}
              options={FORMAT_OPTIONS}
              variant="primary"
              size="md"
            />

            {/* No Compression Placeholder */}
            {settings.format === "original" && (
              <div class="glass-inspector-section flex flex-col justify-center text-center space-y-3 my-2 min-h-42">
                <DatabaseIcon class="size-8 stroke-2 text-editorial/60 mx-auto" />
                <p class="text-[11px] text-editorial font-mono leading-relaxed mx-auto">
                  Selecciona un formato en el menú para aplicar compresión.
                </p>
              </div>
            )}

            {/* JPEG Controls */}
            {settings.format === "jpg" && <JpegControls jpeg={settings.jpeg} />}

            {/* WebP Controls */}
            {settings.format === "webp" && (
              <WebpControls webp={settings.webp} hasAlpha={hasAlpha} />
            )}

            {/* AVIF Controls */}
            {settings.format === "avif" && (
              <AvifControls avif={settings.avif} hasAlpha={hasAlpha} />
            )}

            {/* OXIPNG Controls */}
            {settings.format === "oxipng" && (
              <OxipngControls png={settings.png} hasAlpha={hasAlpha} />
            )}

            {/* PNG Standard Controls */}
            {settings.format === "png" && (
              <div class="glass-inspector-section text-center space-y-2 my-2">
                <p class="text-[11px] text-editorial font-mono leading-relaxed mx-auto">
                  Sin opciones de optimización avanzadas.
                  Solo codificación PNG estándar, sin pérdida de información (8-bit).
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
