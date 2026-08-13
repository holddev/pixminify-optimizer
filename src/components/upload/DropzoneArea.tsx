import { useRef, useState } from "preact/hooks";
import { CloudUploadIcon, ImagePlusIcon } from "lucide-preact";
import { cn } from "../../lib/utils";

const ACCEPTED_MIME_TYPES =
  "image/jpeg,image/png,image/webp,image/avif,image/heic,image/tiff,image/svg+xml";
const ALLOWED_EXTENSIONS = ["JPG", "PNG", "WebP", "AVIF", "HEIC", "TIFF", "SVG"];

interface DropzoneAreaProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

export function DropzoneArea({ onFilesSelected }: DropzoneAreaProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const openPicker = () => fileInputRef.current?.click();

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
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label="Zona de carga de imágenes — arrastra o haz clic para seleccionar"
        onClick={openPicker}
        onKeyDown={(e) => e.key === "Enter" && openPicker()}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        class={cn(
          "relative cursor-pointer rounded-2xl border-2 border-dashed backdrop-blur-md p-6 sm:p-8 md:p-12 transition-all duration-300 focus-visible:outline-none",
          isDragging
            ? "border-mint-neon bg-[rgba(45,212,191,0.08)] shadow-[0_0_50px_rgba(45,212,191,0.25)] scale-[1.01]"
            : "border-teal-cyan/25 bg-glass-bg hover:border-mint-neon/60 hover:bg-[rgba(20,184,166,0.05)] hover:shadow-[0_0_40px_rgba(20,184,166,0.15)]"
        )}
      >
        <div
          class={cn(
            "absolute inset-0 rounded-2xl transition-opacity duration-300 neon-glow pointer-events-none",
            isDragging ? "opacity-100" : "opacity-0 hover:opacity-100"
          )}
        />

        <div class="relative flex flex-col items-center gap-5 text-center">
          <div class="relative">
            <div
              class={cn(
                "absolute inset-0 rounded-full blur-2xl animate-pulse-ring transition-colors duration-300",
                isDragging ? "bg-mint-neon/30" : "bg-teal-cyan/20"
              )}
            />
            <div
              class={cn(
                "relative w-16 h-16 rounded-xl border flex items-center justify-center transition-all duration-300",
                isDragging
                  ? "bg-linear-to-br from-mint-neon/30 to-teal-cyan/20 border-mint-neon/60 scale-110 animate-float [animation-duration:1.3s]"
                  : "bg-linear-to-br from-teal-cyan/20 to-mint-neon/10 border-teal-cyan/30 hover:scale-110"
              )}
            >
              {isDragging ? (
                <CloudUploadIcon class="size-9 text-mint-neon" />
              ) : (
                <ImagePlusIcon class="size-9 text-mint-neon" />
              )}
            </div>
          </div>

          <div>
            {isDragging ? (
              <>
                <p class="text-lg sm:text-xl font-display font-bold text-mint-neon mb-1 drop-shadow-[0_0_12px_rgba(45,212,191,0.6)]">
                  ¡Suelta para cargar!
                </p>
                <p class="text-teal-cyan text-sm">
                  Se añadirán a tu lista de imágenes
                </p>
              </>
            ) : (
              <>
                <p class="text-lg sm:text-xl font-display font-bold text-text-primary mb-1">
                  Arrastra y suelta tus imágenes aquí
                </p>
                <p class="text-text-secondary text-sm">
                  o{" "}
                  <span class="text-mint-neon font-medium underline underline-offset-4 decoration-mint-neon/40 transition-colors hover:text-teal-cyan">
                    explora tus archivos
                  </span>{" "}
                  desde tu dispositivo
                </p>
              </>
            )}
          </div>

          <div
            class={cn(
              "flex flex-wrap justify-center gap-2",
              isDragging && "opacity-0 pointer-events-none"
            )}
          >
            {ALLOWED_EXTENSIONS.map((fmt) => (
              <span
                key={fmt}
                class="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-medium text-mint-neon/80 bg-teal-cyan/10 border border-teal-cyan/20 transition-colors duration-200 hover:border-mint-neon/50 hover:text-mint-neon"
              >
                .{fmt.toLowerCase()}
              </span>
            ))}
          </div>
        </div>
      </div>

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
    </>
  );
}
