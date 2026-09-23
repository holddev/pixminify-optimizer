import { DownloadIcon, Loader2Icon, SlidersHorizontalIcon, XIcon } from "lucide-preact";
import Button from "../../../ui/Button";

interface StripActionDockProps {
  onDownload?: () => void;
  canDownload: boolean;
  isCompressing: boolean;
  inspectorOpen: boolean;
  mobileInspectorOpen: boolean;
  onToggleInspector: () => void;
  onToggleMobileInspector: () => void;
}

export function StripActionDock({
  onDownload,
  canDownload,
  isCompressing,
  inspectorOpen,
  mobileInspectorOpen,
  onToggleInspector,
  onToggleMobileInspector,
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
            disabled={!canDownload || isCompressing}
            aria-label={
              isCompressing
                ? "Optimizando imagen..."
                : canDownload
                  ? "Descargar imagen optimizada"
                  : "No hay imagen lista para descargar"
            }
            title={
              isCompressing
                ? "Optimizando imagen..."
                : canDownload
                  ? "Descargar imagen optimizada"
                  : "No hay imagen lista para descargar"
            }
          >
            {isCompressing ? (
              <Loader2Icon class="size-4.5 md:size-5 animate-spin text-primary" />
            ) : (
              <DownloadIcon class="size-4.5 md:size-5 transition-transform group-hover:translate-y-0.5" />
            )}
          </Button>
          {canDownload && !isCompressing && (
            <span class="absolute top-1 right-1 size-1.5 rounded-full bg-primary border border-primary/20 animate-pulse" />
          )}
        </div>
      )}

      {/* Inspector Toggle Buttons */}
      <div class="shrink-0 flex items-center">
        {/* Desktop Toggle */}
        <Button
          type="button"
          onClick={onToggleInspector}
          class="p-2.5 hidden md:flex"
          variant="solid"
          color={inspectorOpen ? "editorial" : "primary"}
          aria-label={inspectorOpen ? "Cerrar ajustes" : "Abrir ajustes"}
          title={inspectorOpen ? "Cerrar ajustes" : "Abrir ajustes"}
        >
          {inspectorOpen ? (
            <XIcon class="size-4.5 font-bold" />
          ) : (
            <SlidersHorizontalIcon class="size-4.5" />
          )}
        </Button>

        {/* Mobile Toggle */}
        <Button
          type="button"
          onClick={onToggleMobileInspector}
          class="p-2.5 flex md:hidden"
          variant="solid"
          color={mobileInspectorOpen ? "editorial" : "primary"}
          aria-label={mobileInspectorOpen ? "Cerrar ajustes" : "Abrir ajustes"}
          title={mobileInspectorOpen ? "Cerrar ajustes" : "Abrir ajustes"}
        >
          {mobileInspectorOpen ? (
            <XIcon class="size-4.5 font-bold" />
          ) : (
            <SlidersHorizontalIcon class="size-4.5" />
          )}
        </Button>
      </div>
    </div>
  );
}
