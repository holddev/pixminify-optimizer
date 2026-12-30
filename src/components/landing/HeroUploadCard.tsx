import { useCallback } from "preact/hooks";
import { CloudUploadIcon, ImagePlusIcon } from "lucide-preact";
import { addImages } from "../../lib/stores/uploadedImagesStore";
import { toast } from "../../lib/toastStore";
import {
  useDropzone,
  ACCEPTED_FORMAT_LABELS,
  isValidImageFile,
} from "../../hooks/useDropzone";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { HeroCornerAction } from "./hero/HeroCornerAction";
import { HeroCardStatusBar } from "./hero/HeroCardStatusBar";
import { HeroThumbnailStrip } from "./hero/HeroThumbnailStrip";

export default function HeroUploadCard() {
  const handleFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    const validFiles = list.filter(isValidImageFile);
    const rejectedCount = list.length - validFiles.length;

    if (validFiles.length > 0) {
      addImages(validFiles);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("pixminify:hero-pulse"));
      }
    }

    if (rejectedCount > 0) {
      toast.error(
        `${rejectedCount} ${
          rejectedCount === 1
            ? "archivo no compatible"
            : "archivos no compatibles"
        }`
      );
    }
  }, []);

  const {
    fileInputRef,
    openPicker,
    isDragging,
    dragHandlers,
    onFileInputChange,
    handleClipboardPaste,
    acceptedMimeTypes,
  } = useDropzone({
    onFilesSelected: handleFiles,
    enableGlobalPaste: true,
  });

  return (
    <div
      id="hero-upload-card"
      class="relative w-full scroll-mt-16 rounded-2xl bg-editorial text-on-editorial p-3 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.5)] select-none"
    >
      {/* ── Recorte superior derecho + botón principal (suscripción aislada) ── */}
      <HeroCornerAction onPickFiles={openPicker} />

      {/* ── Cabecera de estado + limpiar cola (suscripción aislada) ── */}
      <HeroCardStatusBar />

      {/* ── Zona de Carga Interactiva (compacta y táctil en móvil) ── */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Zona de carga de imágenes"
        onClick={openPicker}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPicker();
          }
        }}
        {...dragHandlers}
        class={cn(
          "relative rounded-xl p-4 sm:p-6 transition-all duration-200 cursor-pointer border-[1.5px] border-dashed flex flex-col items-center text-center gap-2.5 sm:gap-3 group",
          isDragging
            ? "border-primary-dark bg-primary/18 shadow-[inset_0_0_0_1px_rgba(39,138,112,0.3)]"
            : "border-obsidian/22 bg-obsidian/[0.045] hover:border-obsidian/38 hover:bg-obsidian/[0.075] active:bg-obsidian/[0.09]"
        )}
      >
        {/* Icono central */}
        <div
          class={cn(
            "size-10 sm:size-12 rounded-full flex items-center justify-center transition-all duration-200 ring-4 ring-obsidian/[0.07]",
            isDragging
              ? "bg-primary text-obsidian scale-110"
              : "bg-obsidian text-primary group-hover:scale-105"
          )}
        >
          {isDragging ? (
            <CloudUploadIcon class="size-5 sm:size-5.5 animate-bounce" />
          ) : (
            <ImagePlusIcon class="size-5 sm:size-5.5" />
          )}
        </div>

        <div class="space-y-0.5 sm:space-y-1">
          <p class="text-[15px] sm:text-lg font-display font-bold tracking-tight text-obsidian">
            {isDragging ? (
              "Suelta tus imágenes aquí"
            ) : (
              <>
                <span class="sm:hidden">Toca para subir tus imágenes</span>
                <span class="hidden sm:inline">Arrastra tus imágenes aquí</span>
              </>
            )}
          </p>
          <p class="text-xs sm:text-sm text-obsidian/70">
            {isDragging ? (
              "Procesamiento 100% local en tu navegador"
            ) : (
              <>
                <span class="sm:hidden">Desde tu galería o archivos</span>
                <span class="hidden sm:inline">
                  o haz clic para explorar • pega con{" "}
                  <Button
                    variant="ghost"
                    color="neutral"
                    shape="rounded"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClipboardPaste();
                    }}
                    title="Pegar imagen del portapapeles"
                    class="px-1.5 py-0.5 bg-obsidian/12 hover:bg-obsidian text-obsidian hover:text-primary border border-obsidian/15 font-mono text-[11px] font-semibold align-baseline"
                  >
                    Ctrl + V
                  </Button>
                </span>
              </>
            )}
          </p>
        </div>

        {/* Formatos soportados */}
        <div class="flex flex-wrap items-center justify-center gap-1 pt-0.5">
          {ACCEPTED_FORMAT_LABELS.map((fmt) => (
            <span
              key={fmt}
              class="px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-mono font-semibold bg-obsidian/[0.07] border border-obsidian/[0.08] text-obsidian/75"
            >
              {fmt}
            </span>
          ))}
        </div>
      </div>

      {/* ── Bandeja inferior oscura con altura fija y virtualización horizontal ── */}
      <div class="mt-2.5 sm:mt-3 rounded-xl bg-obsidian p-2 sm:p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div class="h-[88px] sm:h-[146px]">
          <HeroThumbnailStrip />
        </div>
      </div>

      {/* Input nativo oculto */}
      <input
        ref={fileInputRef}
        type="file"
        accept={acceptedMimeTypes}
        multiple
        class="sr-only"
        onChange={onFileInputChange}
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  );
}
