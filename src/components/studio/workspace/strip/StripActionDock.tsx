import { DownloadIcon, Loader2Icon, SlidersHorizontalIcon, XIcon } from "lucide-preact";
import Button from "../../../ui/Button";

import type { ComponentType } from "preact";

interface StripActionDockProps {
  onDownload?: () => void;
  canDownload: boolean;
  isProcessing?: boolean;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  downloadTitle?: string;
  downloadIcon?: ComponentType<{ class?: string }>;
}

export function StripActionDock({
  onDownload,
  canDownload,
  isProcessing = false,
  inspectorOpen,
  onToggleInspector,
  downloadTitle = "Descargar",
  downloadIcon: CustomDownloadIcon,
}: StripActionDockProps) {
  return (
    <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
      {/* Download button */}
      {onDownload && (
        <div class="relative">
          <Button
            class="p-2.5 md:p-3"
            variant="fill"
            fillDirection="up"
            type="button"
            onClick={onDownload}
            disabled={!canDownload || isProcessing}
            aria-label={
              isProcessing
                ? "Procesando..."
                : canDownload
                  ? downloadTitle
                  : "No hay imagen lista para descargar"
            }
            title={
              isProcessing
                ? "Procesando..."
                : canDownload
                  ? downloadTitle
                  : "No hay imagen lista para descargar"
            }
          >
            {isProcessing ? (
              <Loader2Icon class="size-4 sm:size-4.5 md:size-5 animate-spin text-primary" />
            ) : CustomDownloadIcon ? (
              <CustomDownloadIcon class="size-4 sm:size-4.5 md:size-5 transition-transform group-hover:translate-y-0.5" />
            ) : (
              <DownloadIcon class="size-4 sm:size-4.5 md:size-5 transition-transform group-hover:translate-y-0.5" />
            )}
          </Button>
          {canDownload && !isProcessing && (
            <span class="absolute top-1 right-1 size-1.5 rounded-full bg-primary border border-primary/20 animate-pulse" />
          )}
        </div>
      )}

      {/* Inspector Toggle Button (Unified for Mobile & Desktop) */}
      <div class="shrink-0 flex items-center">
        <Button
          type="button"
          onClick={onToggleInspector}
          class="p-2.5"
          variant="solid"
          color={inspectorOpen ? "editorial" : "primary"}
          aria-label={inspectorOpen ? "Cerrar ajustes" : "Abrir ajustes"}
          title={inspectorOpen ? "Cerrar ajustes" : "Abrir ajustes"}
        >
          {inspectorOpen ? (
            <XIcon class="size-4 sm:size-4.5 font-bold" />
          ) : (
            <SlidersHorizontalIcon class="size-4 sm:size-4.5" />
          )}
        </Button>
      </div>
    </div>
  );
}
