
import { useEffect } from "preact/hooks";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import { selectedImageId, selectImage } from "../../../lib/stores/uiStore";
import {
  removalMethod,
  activeManualTool,
  toggleManualTool,
  brushSize,
  colorSamples,
  resetMagicWand,
  activeModelMeta,
  modelStatus,
  isProcessing,
  progress,
  results,
  canUndo,
  canRedo,
  undo,
  redo,
  viewMode,
  toggleViewMode,
} from "../../../lib/stores/bgRemovalStore";
import { bgRemovalEngine } from "../../../services/bgRemovalEngine";
import { useBgRemovalCanvas } from "../../../hooks/useBgRemovalCanvas";
import { useBgRemovalHotkeys } from "../../../hooks/useBgRemovalHotkeys";
import { CompactDropzone } from "./CompactDropzone";
import { DropzoneArea } from "../../upload/DropzoneArea";
import { CompareCanvas } from "./CompareCanvas";
import { BgRemovalFloatingBar } from "./bgremoval/BgRemovalFloatingBar";
import { BgRemovalOverlays } from "./bgremoval/BgRemovalOverlays";

interface BgRemovalWorkspaceProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

export function BgRemovalWorkspace({ onFilesSelected }: BgRemovalWorkspaceProps) {
  const images = uploadedImages.value;
  const activeId = selectedImageId.value;
  const method = removalMethod.value;
  const currentTool = activeManualTool.value;
  const currentBrushSize = brushSize.value;
  const samples = colorSamples.value;
  const currentViewMode = viewMode.value;
  const isUndoAvailable = canUndo.value;
  const isRedoAvailable = canRedo.value;

  // AI model state
  const status = modelStatus.value;
  const processing = isProcessing.value;
  const prog = progress.value;
  const modelMeta = activeModelMeta.value;

  // Selected image
  const selected = images.find((img) => img.id === activeId) || images[0] || null;

  // Safe selection inside effect
  useEffect(() => {
    if (selected && activeId !== selected.id) {
      selectImage(selected.id);
    }
  }, [selected?.id, activeId]);

  // Global keyboard shortcuts hook
  useBgRemovalHotkeys({
    imageId: selected?.id,
    brushSize: currentBrushSize,
  });

  // Canvas lifecycle and brush/picker interaction hook
  const {
    resultCanvasRef,
    handleColorPicked,
    handleBrushStrokeStart,
    handleBrushStroke,
    handleBrushStrokeEnd,
  } = useBgRemovalCanvas({
    selected,
    brushSize: currentBrushSize,
  });

  const currentResult = selected ? results.value[selected.id] : null;
  const hasEdits = Boolean(currentResult || samples.length > 0 || bgRemovalEngine.hasEdits);

  return (
    <div class="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar min-w-0 overscroll-contain touch-pan-y select-none">
      {/* Compact upload bar */}
      {selected && <CompactDropzone onFilesSelected={onFilesSelected} />}

      {/* Preview Area */}
      {selected ? (
        <div class="relative flex-1 min-h-0 w-full rounded-2xl overflow-hidden flex flex-col">
          <div class="relative flex-1 min-h-0 w-full">
            <CompareCanvas
              originalSrc={selected.previewUrl}
              resultSrc={currentResult ? currentResult.url : selected.previewUrl}
              resultCanvasRef={resultCanvasRef}
              hasEdits={hasEdits}
              originalLabel="Original"
              resultLabel={hasEdits ? "Sin Fondo" : "Vista Previa"}
              class="h-full"
              activeTool={method === "magic-wand" ? currentTool : "none"}
              brushRadius={currentBrushSize}
              viewMode={currentViewMode}
              onColorPicked={handleColorPicked}
              onBrushStrokeStart={handleBrushStrokeStart}
              onBrushStroke={handleBrushStroke}
              onBrushStrokeEnd={handleBrushStrokeEnd}
            />

            {/* TOP BAR: Floating Tool */}
            <BgRemovalFloatingBar
              method={method}
              currentTool={currentTool}
              onToggleTool={toggleManualTool}
              hasEdits={hasEdits}
              onReset={() => resetMagicWand(selected.id)}
              canUndo={isUndoAvailable}
              canRedo={isRedoAvailable}
              onUndo={() => undo(selected.id)}
              onRedo={() => redo(selected.id)}
              viewMode={currentViewMode}
              onToggleViewMode={toggleViewMode}
            />

            {/* AI OVERLAYS */}
            {method === "ai" && (
              <BgRemovalOverlays
                status={status}
                processing={processing}
                modelMeta={modelMeta}
                progress={prog}
              />
            )}
          </div>
        </div>
      ) : (
        <div class="flex-1 flex flex-col justify-center min-h-0 py-4">
          <DropzoneArea onFilesSelected={onFilesSelected} class="w-full max-w-3xl mx-auto" />
        </div>
      )}
    </div>
  );
}

export default BgRemovalWorkspace;
