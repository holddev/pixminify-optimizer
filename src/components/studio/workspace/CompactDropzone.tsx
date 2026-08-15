import { useRef, useState } from "preact/hooks";
import { CloudUploadIcon } from "lucide-preact";
import { cn } from "../../../lib/utils";

interface CompactDropzoneProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

const ACCEPTED =
  "image/jpeg,image/png,image/webp,image/avif,image/heic,image/tiff,image/svg+xml";

export function CompactDropzone({ onFilesSelected }: CompactDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const openPicker = () => fileInputRef.current?.click();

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
    if (e.dataTransfer?.files.length) onFilesSelected(e.dataTransfer.files);
  };

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      class={cn(
        "flex items-center gap-2 p-2 rounded-xl border border-dashed transition-all duration-200",
        isDragging
          ? "border-emerald-400 bg-emerald-500/8 shadow-[0_0_20px_rgba(16,185,129,0.15)]"
          : "border-emerald-500/15 bg-[#08120C] hover:border-emerald-500/30"
      )}
    >
      <button
        type="button"
        onClick={openPicker}
        class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium hover:bg-emerald-500/15 transition-all cursor-pointer"
      >
        <CloudUploadIcon class="size-3.5" />
        Cargar imagen(es)
      </button>

      <div class="h-5 w-px bg-emerald-500/10" />



      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED}
        multiple
        class="sr-only"
        onChange={(e) => {
          const input = e.target as HTMLInputElement;
          if (input.files?.length) {
            onFilesSelected(input.files);
            input.value = "";
          }
        }}
      />
    </div>
  );
}
