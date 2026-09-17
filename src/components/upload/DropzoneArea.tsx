import { useRef, useState, useEffect } from "preact/hooks";
import {
  CloudUpload,
  ImagePlus,
  ClipboardPaste,
  ArrowRight,
} from "lucide-preact";
import { cn } from "../../lib/utils";
import { toast } from "../../lib/toastStore";
import { Button } from "../ui/Button";

const ACCEPTED_MIME_TYPES =
  "image/jpeg,image/png,image/webp,image/avif,image/heic,image/tiff,image/svg+xml";

interface DropzoneAreaProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

export function DropzoneArea({ onFilesSelected }: DropzoneAreaProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const openPicker = () => fileInputRef.current?.click();

  const handleClipboardPaste = async () => {
    try {
      if (!navigator.clipboard?.read) {
        toast.info("Presiona Ctrl + V para pegar imágenes directamente del portapapeles");
        return;
      }
      const items = await navigator.clipboard.read();
      const files: File[] = [];

      for (const item of items) {
        for (const type of item.types) {
          if (type.startsWith("image/")) {
            const blob = await item.getType(type);
            const ext = type.split("/")[1] || "png";
            const file = new File([blob], `clipboard-${Date.now()}.${ext}`, { type });
            files.push(file);
          }
        }
      }

      if (files.length > 0) {
        onFilesSelected(files);
      } else {
        toast.info("No se encontró ninguna imagen en el portapapeles. Copia una imagen y presiona Ctrl + V.");
      }
    } catch {
      toast.info("Presiona Ctrl + V para pegar imágenes desde el portapapeles.");
    }
  };

  // Listener global de teclado para pegar imágenes (Ctrl+V)
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (!e.clipboardData?.files?.length) return;
      const files: File[] = [];
      for (let i = 0; i < e.clipboardData.files.length; i++) {
        const file = e.clipboardData.files[i];
        if (file.type.startsWith("image/")) {
          files.push(file);
        }
      }
      if (files.length > 0) {
        onFilesSelected(files);
      }
    };

    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [onFilesSelected]);

  const onFileChange = (e: Event) => {
    const input = e.target as HTMLInputElement;
    if (input.files?.length) {
      onFilesSelected(input.files);
      input.value = "";
    }
  };

  const onDragEnter = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (dragCounter.current === 1) setIsDragging(true);
  };

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const onDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current === 0) setIsDragging(false);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDragging(false);
    if (e.dataTransfer?.files.length) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div class="flex flex-col gap-4">
      {/* ── Zona de Arrastre Interactiva (Bloque Upload Section) ── */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Zona de arrastre de imágenes"
        onClick={openPicker}
        onKeyDown={(e) => e.key === "Enter" && openPicker()}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        class={cn(
          "relative rounded-xl p-4 sm:p-5 backdrop-blur-2xl transition-all duration-300 cursor-pointer overflow-hidden border min-h-[260px] sm:min-h-[290px] flex flex-col justify-between",
          isDragging
            ? "border-[2px] border-primary bg-primary/[0.12] shadow-[0_0_50px_rgba(61,187,136,0.4)]"
            : "border-[2px] border-editorial/20 bg-editorial/[0.04] hover:border-editorial/25 hover:bg-editorial/[0.07] hover:shadow-[0_16px_40px_rgba(0,0,0,0.3)]"
        )}
      >
        {/* Halo de luz de fondo */}
        <div
          class={cn(
            "absolute inset-0 bg-radial-emerald pointer-events-none transition-opacity duration-300",
            isDragging ? "opacity-100" : "opacity-30 hover:opacity-60"
          )}
        />

        {/* Contenido Central: Icono y Textos */}
        <div class="relative z-10 flex flex-col items-center text-center py-6 sm:py-8 gap-3 my-auto">
          <div
            class={cn(
              "w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-300",
              isDragging
                ? "bg-primary/15 border-primary text-primary shadow-[0_0_24px_rgba(61,187,136,0.35)]"
                : "bg-white/[0.08] border-white/20 text-primary shadow-[0_0_24px_rgba(61,187,136,0.2)] group-hover:scale-110"
            )}
          >
            {isDragging ? (
              <CloudUpload class="size-8 text-primary animate-bounce" />
            ) : (
              <ImagePlus class="size-8 text-primary" />
            )}
          </div>

          <div class="space-y-1.5">
            <p
              class={cn(
                "text-lg sm:text-xl font-display font-bold tracking-tight transition-colors duration-200",
                isDragging
                  ? "text-primary drop-shadow-[0_0_12px_rgba(61,187,136,0.4)]"
                  : "text-editorial"
              )}
            >
              {isDragging
                ? "Suelta tus fotos aquí"
                : "Arrastra y suelta tus fotos aquí"}
            </p>

            <p
              class={cn(
                "text-xs sm:text-sm max-w-sm transition-colors duration-200",
                isDragging ? "text-primary/90" : "text-text-secondary"
              )}
            >
              {isDragging
                ? "Se procesarán al instante en tu equipo • 100% privado y seguro"
                : "o haz clic para explorar tus archivos • Soporta pegar con Ctrl + V"}
            </p>

            {/* Formatos soportados por el input como aviso visual (siempre visibles) */}
            <div class="flex flex-wrap items-center justify-center gap-1.5 pt-2">
              <span class="text-[11px] font-mono text-text-muted">Formatos:</span>
              {["JPG", "PNG", "WebP", "AVIF", "HEIC", "TIFF", "SVG"].map((fmt) => (
                <span
                  key={fmt}
                  class={cn(
                    "px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold transition-all duration-200",
                    isDragging
                      ? "bg-primary/15 border border-primary/35 text-text-emerald shadow-sm"
                      : "bg-white/[0.05] border border-white/10 text-editorial/85"
                  )}
                >
                  {fmt}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Barra inferior dentro de la Upload Section */}
        <div
          class="relative z-10 w-full flex items-center justify-end gap-3 pt-3 border-t border-white/10"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="icon"
            variant="glass"
            shape="md"
            title="Examinar archivos"
            onClick={openPicker}
            icon={ImagePlus}
          />
          <Button
            size="icon"
            variant="glass"
            shape="md"
            title="Pegar imagen del portapapeles (Ctrl + V)"
            onClick={handleClipboardPaste}
            icon={ClipboardPaste}
          />
        </div>
      </div>

      {/* Inputs nativos ocultos */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_MIME_TYPES}
        multiple
        class="sr-only"
        onChange={onFileChange}
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  );
}
