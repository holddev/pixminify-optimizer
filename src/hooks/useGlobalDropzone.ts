import { useEffect } from "preact/hooks";
import { signal } from "@preact/signals";

/**
 * Reactive flag that is `true` while image files are being dragged anywhere
 * over the app window. Used by the studio shell to dim the UI and by the
 * upload tile to switch to the "drop here" icon.
 */
export const isDraggingFiles = signal(false);

const dragContainsFiles = (event: DragEvent): boolean =>
  Array.from(event.dataTransfer?.types ?? []).includes("Files");

interface UseGlobalDropzoneOptions {
  onFilesSelected: (files: FileList | File[]) => void;
}

/**
 * Enables dropping or pasting (`Ctrl + V`) image files anywhere on the page.
 *
 * - Shows the global drag state for the visual overlay.
 * - Drops or pastes anywhere in the Studio are processed by `onFilesSelected`.
 */
export function useGlobalDropzone({ onFilesSelected }: UseGlobalDropzoneOptions) {
  useEffect(() => {
    const resetDrag = () => {
      isDraggingFiles.value = false;
    };

    const handleDragEnter = (event: DragEvent) => {
      if (!dragContainsFiles(event)) return;
      event.preventDefault();
      isDraggingFiles.value = true;
    };

    const handleDragOver = (event: DragEvent) => {
      if (!dragContainsFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }
      isDraggingFiles.value = true;
    };

    const handleDragLeave = (event: DragEvent) => {
      if (!isDraggingFiles.value) return;
      // `relatedTarget` is null (or outside the document) only when the
      // pointer actually leaves the browser window, avoiding flicker when
      // moving between child elements.
      const nextTarget = event.relatedTarget as Node | null;
      if (!nextTarget || !document.documentElement.contains(nextTarget)) {
        resetDrag();
      }
    };

    // Capture phase: always clear the visual state, even when a nested
    // dropzone stops propagation of the drop event.
    const handleDropReset = (event: DragEvent) => {
      if (!isDraggingFiles.value && !dragContainsFiles(event)) return;
      resetDrag();
    };

    // Bubble phase: process files dropped outside a dedicated dropzone.
    const handleDrop = (event: DragEvent) => {
      const files = event.dataTransfer?.files;
      if (!files?.length) return;
      event.preventDefault();
      onFilesSelected(files);
    };

    // Global Ctrl+V paste support across the entire Studio.
    const handlePaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const files = event.clipboardData?.files;
      if (!files?.length) return;
      event.preventDefault();
      onFilesSelected(files);
    };

    window.addEventListener("dragenter", handleDragEnter, true);
    window.addEventListener("dragover", handleDragOver, true);
    window.addEventListener("dragleave", handleDragLeave, true);
    window.addEventListener("drop", handleDropReset, true);
    window.addEventListener("drop", handleDrop);
    window.addEventListener("paste", handlePaste);
    window.addEventListener("dragend", resetDrag);
    window.addEventListener("blur", resetDrag);

    return () => {
      window.removeEventListener("dragenter", handleDragEnter, true);
      window.removeEventListener("dragover", handleDragOver, true);
      window.removeEventListener("dragleave", handleDragLeave, true);
      window.removeEventListener("drop", handleDropReset, true);
      window.removeEventListener("drop", handleDrop);
      window.removeEventListener("paste", handlePaste);
      window.removeEventListener("dragend", resetDrag);
      window.removeEventListener("blur", resetDrag);
      resetDrag();
    };
  }, [onFilesSelected]);
}
