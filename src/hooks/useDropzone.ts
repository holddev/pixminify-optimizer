import { useRef, useState, useEffect } from "preact/hooks";
import { toast } from "../lib/toastStore";

export const ACCEPTED_MIME_TYPES =
  "image/jpeg,image/png,image/webp,image/avif,image/heic,image/tiff,image/svg+xml";

const ACCEPTED_MIME_SET = new Set(ACCEPTED_MIME_TYPES.split(","));

export const ALLOWED_IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
  "heic",
  "tiff",
  "svg",
]);

export const ACCEPTED_FORMAT_LABELS = [
  "JPG",
  "PNG",
  "WebP",
  "AVIF",
  "HEIC",
  "TIFF",
  "SVG",
] as const;

export function isValidImageFile(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (ALLOWED_IMAGE_EXTENSIONS.has(ext)) return true;
  if (file.type && ACCEPTED_MIME_SET.has(file.type.toLowerCase())) return true;
  return false;
}

export interface UseDropzoneOptions {
  onFilesSelected: (files: FileList | File[]) => void;
  enableGlobalPaste?: boolean;
}

export function useDropzone({
  onFilesSelected,
  enableGlobalPaste = true,
}: UseDropzoneOptions) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const openPicker = () => {
    fileInputRef.current?.click();
  };

  const processFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    const valid = list.filter((f) => f.type.startsWith("image/"));

    if (valid.length === 0 && list.length > 0) {
      toast.error("Formato no compatible. Sube una imagen.");
      return;
    }

    if (valid.length > 0) {
      if (valid.length < list.length) {
        toast.info(
          `Se ignoraron ${list.length - valid.length} archivos que no eran imágenes.`
        );
      }
      onFilesSelected(valid);
    }
  };

  const handleClipboardPaste = async () => {
    try {
      if (!navigator.clipboard?.read) {
        toast.info("Presiona Ctrl + V para pegar imágenes.");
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
        processFiles(files);
      } else {
        toast.info("No se encontraron imágenes en el portapapeles.");
      }
    } catch {
      toast.info("Presiona Ctrl + V para pegar imágenes.");
    }
  };

  // Global Ctrl+V paste listener
  useEffect(() => {
    if (!enableGlobalPaste) return;

    const handleGlobalPaste = (e: ClipboardEvent) => {
      // Don't intercept paste inside text inputs or textareas
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!e.clipboardData?.files?.length) return;
      processFiles(e.clipboardData.files);
    };

    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [enableGlobalPaste, onFilesSelected]);

  const onFileInputChange = (e: Event) => {
    const input = e.target as HTMLInputElement;
    if (input.files?.length) {
      processFiles(input.files);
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

    if (e.dataTransfer?.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  };

  return {
    fileInputRef,
    openPicker,
    isDragging,
    dragHandlers: {
      onDragEnter,
      onDragOver,
      onDragLeave,
      onDrop,
    },
    onFileInputChange,
    handleClipboardPaste,
    acceptedMimeTypes: ACCEPTED_MIME_TYPES,
  };
}
