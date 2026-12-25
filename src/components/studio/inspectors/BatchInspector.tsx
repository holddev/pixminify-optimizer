import {
  compressorSettings,
  updateOutputFormat,
  batchSettings,
  updateBatchRenameSetting,
  updateBatchSetting,
  selectedImageId,
} from "../../../lib/stores/index";
import type { OutputFormat } from "../../../types";
import { uploadedImages, imageCount } from "../../../lib/stores/uploadedImagesStore";
import { generateBatchFilename } from "../../../utils/naming";
import { useImageResize } from "../../../hooks/useImageResize";
import { Select } from "../../ui/Select";
import { ResizeControls } from "./compressor/ResizeControls";
import { QuantizeControls } from "./compressor/QuantizeControls";
import { JpegControls } from "./compressor/JpegControls";
import { WebpControls } from "./compressor/WebpControls";
import { AvifControls } from "./compressor/AvifControls";
import { OxipngControls } from "./compressor/OxipngControls";
import { BatchRenameSection } from "./batch/BatchRenameSection";
import { BatchZipSection } from "./batch/BatchZipSection";

const FORMATS: { id: OutputFormat; label: string }[] = [
  { id: "original", label: "Original (Sin Cambios)" },
  { id: "webp", label: "WEBP (Recomendado Web)" },
  { id: "avif", label: "AVIF (Alta Eficiencia)" },
  { id: "jpg", label: "JPEG (MozJPEG)" },
  { id: "png", label: "PNG (Standard 8-bit)" },
  { id: "oxipng", label: "PNG (OxiPNG Optimizado)" },
];

export function BatchInspector() {
  const settings = compressorSettings.value;
  const bSettings = batchSettings.value;
  const count = imageCount.value;
  const images = uploadedImages.value;
  const activeId = selectedImageId.value;
  const selectedImage =
    images.find((img) => img.id === activeId) || images[0] || null;

  // Custom hook for handling image dimensions and scaling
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
    selectedImage?.type &&
    ["image/png", "image/webp", "image/avif", "image/svg+xml"].includes(
      selectedImage.type.toLowerCase()
    )
  );

  // Live preview for filename
  const sampleOriginalName = selectedImage?.name || "foto-ejemplo_01.jpg";
  const sampleFilename = generateBatchFilename(
    sampleOriginalName,
    settings.format === "original" ? "webp" : settings.format,
    bSettings.rename
  );

  return (
    <div class="flex flex-col h-full min-h-0 overflow-hidden p-1">

      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 custom-scrollbar space-y-4 pb-3 touch-pan-y">
        {/* Edición y preprocesado */}
        <div class="space-y-2.5">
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

          <QuantizeControls quantize={settings.quantize} />
        </div>

        {/* Formato de salida y compresión */}
        <div class="space-y-2.5 py-1">
          <div class="flex items-center gap-2 px-0.5">
            <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial">
              Formato & Compresión
            </span>
            <div class="h-px flex-1 bg-border-subtle" />
          </div>

          <Select
            value={settings.format}
            onChange={(val) => updateOutputFormat(val as OutputFormat)}
            options={FORMATS.map((fmt) => ({ value: fmt.id, label: fmt.label }))}
            variant="primary"
            size="md"
          />

          {settings.format === "original" && (
            <div class="glass-inspector-section text-center space-y-1.5 my-2">
              <p class="text-[11px] text-editorial font-mono leading-relaxed max-w-[220px] mx-auto">
                Se mantendrá el formato de cada imagen original o se aplicará WebP por defecto si no es compatible.
              </p>
            </div>
          )}

          {settings.format === "jpg" && <JpegControls jpeg={settings.jpeg} />}

          {(settings.format === "webp") && (
            <WebpControls webp={settings.webp} hasAlpha={hasAlpha} />
          )}

          {settings.format === "avif" && (
            <AvifControls avif={settings.avif} hasAlpha={hasAlpha} />
          )}

          {settings.format === "oxipng" && (
            <OxipngControls png={settings.png} hasAlpha={hasAlpha} />
          )}

          {settings.format === "png" && (
            <div class="glass-inspector-section text-center space-y-1.5 my-2">
              <p class="text-[11px] text-editorial font-mono leading-relaxed max-w-[220px] mx-auto">
                Sin opciones de optimización avanzadas. Solo codificación PNG estándar (8-bit).
              </p>
            </div>
          )}
        </div>

        {/* Nomenclatura y renombrado */}
        <BatchRenameSection
          settings={bSettings.rename}
          sampleFilename={sampleFilename}
          onChange={updateBatchRenameSetting}
        />

        {/* Configuración de descarga ZIP */}
        <BatchZipSection
          zipFilename={bSettings.zipFilename}
          count={count}
          onChange={(val) => updateBatchSetting("zipFilename", val)}
        />
      </div>
    </div>
  );
}
