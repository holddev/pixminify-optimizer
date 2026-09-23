import { CloudUploadIcon } from "lucide-preact";
import { cn } from "../../../lib/utils";
import Button from "../../ui/Button";
import { useDropzone } from "../../../hooks/useDropzone";

interface CompactDropzoneProps {
  onFilesSelected: (files: FileList | File[]) => void;
  class?: string;
}

export function CompactDropzone({ onFilesSelected, class: className }: CompactDropzoneProps) {
  const {
    fileInputRef,
    openPicker,
    isDragging,
    dragHandlers,
    onFileInputChange,
    acceptedMimeTypes,
  } = useDropzone({
    onFilesSelected,
    enableGlobalPaste: false,
  });

  return (
    <div class={cn("flex items-center gap-2.5 sm:gap-3 w-full shrink-0", className)}>
      {/* Upload image space */}
      <div
        {...dragHandlers}
        class={cn(
          "flex-1 flex items-center justify-end sm:justify-start gap-2.5 px-2.5 py-1.5 rounded-lg border transition-all duration-200 min-w-0",
          isDragging
            ? "border-primary bg-primary/20 shadow-[0_0_24px_rgba(61,187,136,0.25)]"
            : "border-card bg-card hover:border-white/20 shadow-sm"
        )}
      >
        <Button
          class="gap-1.5"
          variant="soft"
          type="button"
          onClick={openPicker}
        >
          <CloudUploadIcon class="size-3.5" />
          <span>Cargar imagen(es)</span>
        </Button>

        <div class="h-5 w-px bg-border-subtle shrink-0 hidden sm:block" />

        <span class="text-[11px] text-editorial/50 font-mono truncate hidden sm:inline select-none">
          Arrastra o suelta archivos aquí
        </span>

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
    </div>
  );
}
