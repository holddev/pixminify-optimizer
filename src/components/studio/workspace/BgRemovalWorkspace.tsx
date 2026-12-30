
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
  modelCacheState,
  isProcessing,
  progress,
  results,
  canUndo,
  canRedo,
  undo,
  redo,
  viewMode,
  toggleViewMode,
  samAction,
  samStatus,
  samPoints,
  samHover,
  samEmbeddingStatus,
  samEncodingPercent,
  isHairRefining,
  engineImageId,
} from "../../../lib/stores/bgRemovalStore";
import type { CompareActiveTool } from "../../../hooks/useCompareCanvasTools";
import { Loader2Icon } from "lucide-preact";
import { bgRemovalEngine } from "../../../services/bgRemovalEngine";
import { useBgRemovalCanvas } from "../../../hooks/useBgRemovalCanvas";
import { useBgRemovalHotkeys } from "../../../hooks/useBgRemovalHotkeys";
import { StudioEmptyState } from "./StudioEmptyState";
import { CompareCanvas } from "./CompareCanvas";
import { BgRemovalFloatingBar } from "./bgremoval/BgRemovalFloatingBar";
import { BgRemovalOverlays } from "./bgremoval/BgRemovalOverlays";
import { BgRemovalWaveLoader } from "./bgremoval/BgRemovalWaveLoader";

export function BgRemovalWorkspace() {
  const images = uploadedImages.value;
  const activeId = selectedImageId.value;
  const method = removalMethod.value;
  const currentTool = activeManualTool.value;
  const currentBrushSize = brushSize.value;
  const samples = colorSamples.value;
  const currentViewMode = viewMode.value;
  const isUndoAvailable = canUndo.value;
  const isRedoAvailable = canRedo.value;

  // SlimSAM state
  const samReady = samStatus.value === "ready";
  const samModelLoading = samStatus.value === "loading";
  const samPointsValue = samPoints.value;
  const samHoverValue = samHover.value;
  const samEncoding = samEmbeddingStatus.value === "encoding";
  const samPercent = samEncodingPercent.value;

  // Resolve which canvas tool is active for the current method.
  // - Color: wand/brushes as selected.
  // - Auto: always the hand (the AI result can be refined from the Color tab).
  // - Target: SAM points; the hand icon stays active as the base navigation
  //   mode, exactly like in the other two sections.
  const activeCanvasTool: CompareActiveTool =
    method === "ai"
      ? "none"
      : method === "sam" && samReady
        ? samAction.value === "add"
          ? "sam-add"
          : "sam-subtract"
        : currentTool;

  // Same hand state in all three sections: active when no manual brush/picker
  // is selected (entering AI/SAM resets it to "none").
  const handActive = method === "ai" ? true : currentTool === "none";

  const handleHandClick = () => {
    toggleManualTool("none");
  };

  // AI model state
  const status = modelStatus.value;
  const processing = isProcessing.value;
  const prog = progress.value;
  const modelMeta = activeModelMeta.value;
  const cacheState = modelCacheState.value;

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
    handleSamClick,
    handleSamHover,
    handleSamLeave,
  } = useBgRemovalCanvas({
    selected,
    brushSize: currentBrushSize,
  });

  const currentResult = selected ? results.value[selected.id] : null;
  const isEngineReadyForSelected = Boolean(
    selected && engineImageId.value === selected.id && bgRemovalEngine.isReady
  );
  const hasEdits = Boolean(
    currentResult ||
      samples.length > 0 ||
      (isEngineReadyForSelected && bgRemovalEngine.hasEdits)
  );

  return (
    <div class="flex flex-col gap-2 h-full overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar min-w-0 overscroll-contain touch-pan-y select-none">
      {/* Preview Area */}
      {selected ? (
        <div class="relative flex-1 min-h-0 w-full rounded-lg overflow-hidden flex flex-col">
          <div class="relative flex-1 min-h-0 w-full">
            <CompareCanvas
              originalSrc={selected.previewUrl}
              resultSrc={currentResult ? currentResult.url : selected.previewUrl}
              resultCanvasRef={isEngineReadyForSelected ? resultCanvasRef : undefined}
              hasEdits={hasEdits}
              originalLabel="Original"
              resultLabel={hasEdits ? "Sin Fondo" : "Vista Previa"}
              class="h-full"
              activeTool={activeCanvasTool}
              brushRadius={currentBrushSize}
              viewMode={currentViewMode}
              onColorPicked={handleColorPicked}
              onBrushStrokeStart={handleBrushStrokeStart}
              onBrushStroke={handleBrushStroke}
              onBrushStrokeEnd={handleBrushStrokeEnd}
              onSamClick={handleSamClick}
              onSamHover={handleSamHover}
              onSamLeave={handleSamLeave}
              samPoints={samPointsValue}
              samHover={samHoverValue}
              originalWidth={selected.naturalWidth}
              originalHeight={selected.naturalHeight}
              locked={method === "ai" && status === "loading"}
              overlay={
                method === "ai" && processing && status !== "loading" ? (
                  <BgRemovalWaveLoader
                    imageSrc={
                      currentResult ? currentResult.url : selected.previewUrl
                    }
                    imageFile={selected.file}
                  />
                ) : null
              }
            />

            {/* TOP BAR: Floating Tool */}
            <BgRemovalFloatingBar
              method={method}
              currentTool={currentTool}
              onToggleTool={toggleManualTool}
              handActive={handActive}
              onHandClick={handleHandClick}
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
                cacheState={cacheState}
              />
            )}

            {/* SLIMSAM: compact status pill while loading / encoding */}
            {method === "sam" && (samModelLoading || samEncoding) && (
              <div class="absolute bottom-14 sm:bottom-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
                <div class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-obsidian/92 border border-white/12 backdrop-blur-xl shadow-xl">
                  <Loader2Icon class="size-3.5 animate-spin text-primary" />
                  <span class="text-[10px] font-mono text-editorial/80">
                    {samModelLoading
                      ? "Cargando SlimSAM-77..."
                      : `Preparando imagen${samPercent ? ` · ${samPercent}%` : "..."}`}
                  </span>
                </div>
              </div>
            )}

            {/* SLIMSAM: hair matting indicator (only while the pass runs) */}
            {method === "sam" && isHairRefining.value && (
              <div class="absolute top-11 right-2 sm:top-11 sm:right-2.5 z-30 pointer-events-none">
                <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-obsidian/92 border border-primary/30 backdrop-blur-xl shadow-xl">
                  <Loader2Icon class="size-3 animate-spin text-primary" />
                  <span class="text-[10px] font-mono text-primary">
                    Refinando pelo…
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <StudioEmptyState />
      )}
    </div>
  );
}

export default BgRemovalWorkspace;
