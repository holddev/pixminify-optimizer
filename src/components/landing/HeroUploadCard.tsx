import { useCallback } from "preact/hooks";
import {
  ZapIcon,
  ArrowRight,
  CloudUploadIcon,
  ImagePlusIcon,
  Trash2,
  LayersIcon,
} from "lucide-preact";
import {
  uploadedImages,
  hasImages,
  imageCount,
  totalSize,
  addImages,
  removeImage,
  clearAllImages,
} from "../../lib/stores/uploadedImagesStore";
import { toast } from "../../lib/toastStore";
import {
  useDropzone,
  ACCEPTED_FORMAT_LABELS,
  isValidImageFile,
} from "../../hooks/useDropzone";
import { cn, formatBytes } from "../../lib/utils";
import { Button } from "../ui/Button";
import { HeroImageCard } from "./hero/HeroImageCard";

export default function HeroUploadCard() {
  const images = uploadedImages.value;
  const count = imageCount.value;
  const hasAny = hasImages.value;
  const bytes = totalSize.value;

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
        `${rejectedCount} ${rejectedCount === 1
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

  const handleClear = () => {
    if (count > 0) {
      clearAllImages();
      toast.info("Cola de imágenes limpiada.");
    }
  };

  return (
    <div
      id="hero-upload-card"
      class="relative w-full scroll-mt-16 rounded-2xl bg-editorial text-on-editorial p-4 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.5)] select-none"
    >
      {/* ── Recorte en esquina superior derecha con dos curvas SVG cóncavas (radio 2xl = 16px) ── */}
      <div class="absolute top-0 right-0 z-20 bg-obsidian rounded-bl-2xl pb-3 pl-3.5">
        <svg
          class="absolute top-0 right-full size-4 pointer-events-none block fill-obsidian"
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="M0 0 H16 V16 A16 16 0 0 0 0 0 Z" />
        </svg>

        <svg
          class="absolute top-full right-0 size-4 pointer-events-none block fill-obsidian"
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="M0 0 H16 V16 A16 16 0 0 0 0 0 Z" />
        </svg>

        {/* Botón principal: "Comenzar" -> cambia a "Ir al Studio" al subir imágenes */}
        <Button
          variant={hasAny ? "solid" : "fill"}
          color="primary"
          fillDirection="right"
          href={hasAny ? "/studio" : undefined}
          onClick={hasAny ? undefined : openPicker}
          class="h-11 px-5 text-sm font-bold rounded-xl!"
        >
          {hasAny ? (
            <>
              <span>{`Ir al Studio (${count})`}</span>
              <ArrowRight class="size-4" />
            </>
          ) : (
            <>
              <ZapIcon class="size-4" />
              <span>Comenzar</span>
            </>
          )}
        </Button>
      </div>

      {/* ── Cabecera de la card (dejando espacio al recorte superior derecho) ── */}
      <div class="flex items-center gap-2 pr-44 sm:pr-52 mb-3.5 h-9">
        <span class="min-w-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-obsidian text-editorial text-[11px] font-mono font-semibold tracking-tight shadow-xs">
          <span
            class={cn(
              "size-1.5 rounded-full shrink-0",
              hasAny ? "bg-primary animate-pulse" : "bg-editorial/50"
            )}
          />
          <span class="truncate">
            {hasAny
              ? `${count} ${count === 1 ? "imagen" : "imágenes"} · ${formatBytes(bytes)}`
              : "Carga local · Sin límites"}
          </span>
        </span>

        {hasAny && (
          <Button
            variant="solid"
            color="destructive"
            shape="pill"
            onClick={handleClear}
            title="Limpiar cola"
            class="shrink-0 px-2.5 py-1.5 text-[11px] font-mono shadow-none"
          >
            <Trash2 class="size-3" />
            <span class="hidden sm:inline">Limpiar</span>
          </Button>
        )}
      </div>

      {/* ── Zona de Arrastre Interactiva ── */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Zona de arrastre de imágenes"
        onClick={openPicker}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPicker();
          }
        }}
        {...dragHandlers}
        class={cn(
          "relative rounded-xl p-5 sm:p-6 transition-all duration-200 cursor-pointer border-[1.5px] border-dashed flex flex-col items-center text-center gap-3 group",
          isDragging
            ? "border-primary-dark bg-primary/18 shadow-[inset_0_0_0_1px_rgba(39,138,112,0.3)]"
            : "border-obsidian/22 bg-obsidian/[0.045] hover:border-obsidian/38 hover:bg-obsidian/[0.075]"
        )}
      >
        {/* Icono central */}
        <div
          class={cn(
            "size-12 rounded-full flex items-center justify-center transition-all duration-200 ring-4 ring-obsidian/[0.07]",
            isDragging
              ? "bg-primary text-obsidian scale-110"
              : "bg-obsidian text-primary group-hover:scale-105"
          )}
        >
          {isDragging ? (
            <CloudUploadIcon class="size-5.5 animate-bounce" />
          ) : (
            <ImagePlusIcon class="size-5.5" />
          )}
        </div>

        <div class="space-y-1">
          <p class="text-base sm:text-lg font-display font-bold tracking-tight text-obsidian">
            {isDragging
              ? "Suelta tus imágenes aquí"
              : "Arrastra tus imágenes aquí"}
          </p>
          <p class="text-xs sm:text-sm text-obsidian/70">
            {isDragging ? (
              "Procesamiento 100% local en tu navegador"
            ) : (
              <>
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
              </>
            )}
          </p>
        </div>

        {/* Formatos soportados */}
        <div class="flex flex-wrap items-center justify-center gap-1 pt-0.5">
          {ACCEPTED_FORMAT_LABELS.map((fmt) => (
            <span
              key={fmt}
              class="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-obsidian/[0.07] border border-obsidian/[0.08] text-obsidian/75"
            >
              {fmt}
            </span>
          ))}
        </div>
      </div>

      {/* ── Bandeja inferior oscura con altura fija (cero saltos al cargar) ── */}
      <div class="mt-3 rounded-xl bg-obsidian p-2.5 sm:p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div class="h-[136px] sm:h-[146px]">
          {hasAny ? (
            <div
              onWheel={(e) => {
                if (e.deltaY !== 0) {
                  e.preventDefault();
                  e.currentTarget.scrollLeft += e.deltaY;
                }
              }}
              class="h-full flex items-center gap-2.5 overflow-x-auto overflow-y-hidden custom-scrollbar no-scrollbar-mobile pt-0.5 pb-1.5 scroll-smooth touch-pan-x"
            >
              {images.map((img) => (
                <HeroImageCard key={img.id} image={img} onRemove={removeImage} />
              ))}
            </div>
          ) : (
            <div class="h-full flex items-center justify-center gap-2.5 px-2 text-editorial/65">
              <div class="size-8 rounded-lg bg-editorial/10 border border-editorial/15 flex items-center justify-center text-editorial/70 shrink-0">
                <LayersIcon class="size-4" />
              </div>
              <p class="text-xs font-mono leading-snug">
                Tus imágenes cargadas aparecerán aquí listas para el Studio.
              </p>
            </div>
          )}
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
