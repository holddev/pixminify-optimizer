import { useBatchActions } from "../../../../hooks/useBatchActions";
import { BatchActionButtons } from "../../inspectors/batch/BatchActionButtons";
import { isInspectorOpen, toggleInspector } from "../../../../lib/stores/uiStore";
import { uploadedImages, totalSize } from "../../../../lib/stores/uploadedImagesStore";
import { formatBytes, cn } from "../../../../lib/utils";
import Button from "../../../ui/Button";
import {
  SlidersHorizontalIcon,
  XIcon,
  LayersIcon,
} from "lucide-preact";

interface BatchBottomBarProps {
  class?: string;
}

export function BatchBottomBar({ class: className }: BatchBottomBarProps) {
  const images = uploadedImages.value;
  const count = images.length;
  const inspectorOpen = isInspectorOpen.value;

  const {
    progress,
    pendingCount,
    hasPartialResults,
    handleStartBatch,
    handleCancelBatch,
    handleDownloadZip,
  } = useBatchActions();

  return (
    <div
      class={cn(
        "pr-2 w-full min-w-0 max-w-full flex items-center justify-end sm:justify-between gap-2 m-1 shrink-0 overflow-hidden select-none",
        className
      )}
    >
      {/* Left side: Batch summary info badge */}
      <div class="hidden sm:flex items-center gap-2 min-w-0 px-2.5 py-1.5 rounded-lg bg-card border border-white/5 font-mono text-xs text-editorial shadow-xs">
        <LayersIcon class="size-4 text-primary shrink-0" />
        <span class="font-bold text-editorial truncate">
          {count} {count === 1 ? "imagen" : "imágenes"}
        </span>
        {count > 0 && (
          <span class="text-editorial/50 text-[11px]">
            ({formatBytes(totalSize.value)})
          </span>
        )}
      </div>

      {/* Right side: Action Buttons + Inspector Toggle */}
      <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <BatchActionButtons
          progress={progress}
          count={count}
          pendingCount={pendingCount}
          hasPartialResults={hasPartialResults}
          onStartBatch={handleStartBatch}
          onCancelBatch={handleCancelBatch}
          onDownloadZip={handleDownloadZip}
        />

        {/* Toggle Inspector Button */}
        <Button
          type="button"
          onClick={toggleInspector}
          class="p-2.5"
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
      </div>
    </div>
  );
}

export default BatchBottomBar;
