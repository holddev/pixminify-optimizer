import type { ComponentChildren, RefObject } from "preact";
import { useEffect } from "preact/hooks";
import { uploadedImages } from "../../../lib/stores/uploadedImagesStore";
import { selectedImageId, selectImage } from "../../../lib/stores/uiStore";
import {
  cropCamera,
  resetCropCamera,
  rotationAngle,
  fineRotationAngle,
  flipH,
  flipV,
} from "../../../lib/stores/cropWatermarkStore";
import { useCropWatermark } from "../../../hooks/useCropWatermark";
import { StudioEmptyState } from "./StudioEmptyState";
import { CropInteractiveBox } from "./crop/CropInteractiveBox";
import { CropFloatingBar } from "./crop/CropFloatingBar";

interface CropStageImageProps {
  src: string;
  stageWidth: number;
  stageHeight: number;
  isRotated90: boolean;
}

/**
 * Isolated image transform layer so sliding fine-rotation or flipping
 * never re-renders the toolbar or interactive crop overlay.
 */
function CropStageImage({
  src,
  stageWidth,
  stageHeight,
  isRotated90,
}: CropStageImageProps) {
  const totalRotation = rotationAngle.value + fineRotationAngle.value;
  const imgWidth = isRotated90 ? stageHeight : stageWidth;
  const imgHeight = isRotated90 ? stageWidth : stageHeight;

  return (
    <div class="absolute inset-0 overflow-hidden rounded-lg pointer-events-none">
      <img
        src={src}
        alt="Recorte en edición"
        class="absolute top-1/2 left-1/2 object-fill pointer-events-none transition-transform duration-75 ease-out"
        style={{
          width: `${imgWidth}px`,
          height: `${imgHeight}px`,
          maxWidth: "none",
          maxHeight: "none",
          transform: `translate(-50%, -50%) rotate(${totalRotation}deg) scale(${flipH.value ? -1 : 1}, ${flipV.value ? -1 : 1})`,
        }}
      />
    </div>
  );
}

interface CropCameraStageProps {
  containerRef: RefObject<HTMLDivElement>;
  stageWidth: number;
  stageHeight: number;
  children: ComponentChildren;
}

/**
 * Isolated GPU-composited camera wrapper subscribing only to `cropCamera`
 * so auto-zoom transitions animate smoothly at 60fps without re-rendering
 * the workspace or toolbar.
 */
function CropCameraStage({
  containerRef,
  stageWidth,
  stageHeight,
  children,
}: CropCameraStageProps) {
  const { zoom, tx, ty } = cropCamera.value;

  return (
    <div
      ref={containerRef}
      class="relative select-none shadow-lg rounded-lg transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
      style={{
        width: `${stageWidth}px`,
        height: `${stageHeight}px`,
        transformOrigin: "center center",
        transform: `translate3d(${tx}px, ${ty}px, 0) scale(${zoom})`,
      }}
    >
      {children}
    </div>
  );
}

export function CropWatermarkWorkspace() {
  const images = uploadedImages.value;
  const activeId = selectedImageId.value;

  const selected =
    images.find((img) => img.id === activeId) || images[0] || null;

  useEffect(() => {
    if (selected && activeId !== selected.id) {
      selectImage(selected.id);
    }
  }, [selected?.id, activeId]);

  const {
    viewportRef,
    containerRef,
    effectiveWidth,
    effectiveHeight,
    isRotated90,
    stageSize,
    handleCropDragEnd,
  } = useCropWatermark({
    selectedImage: selected,
  });

  if (!selected) {
    return <StudioEmptyState />;
  }

  const hasStage = stageSize.width > 0 && stageSize.height > 0;

  return (
    <div class="flex flex-col gap-2 h-full overflow-hidden min-w-0 select-none">
      <div class="bg-card relative flex-1 min-h-0 w-full overflow-hidden flex flex-col border-0 rounded-lg">
        {/* TOP TOOLBAR: Barra fija superior */}
        <div class="shrink-0 flex items-center justify-center pt-2 px-2 z-20">
          <CropFloatingBar />
        </div>

        {/* CANVAS / INTERACTIVE DISPLAY */}
        <div
          ref={viewportRef}
          onDblClick={(e) => {
            if (e.target === e.currentTarget) resetCropCamera();
          }}
          class="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden"
        >
          {hasStage && (
            <CropCameraStage
              containerRef={containerRef}
              stageWidth={stageSize.width}
              stageHeight={stageSize.height}
            >
              {/* Base Image matching CropWatermarkEngine baseCanvas geometry 1:1 */}
              <CropStageImage
                src={selected.previewUrl}
                stageWidth={stageSize.width}
                stageHeight={stageSize.height}
                isRotated90={isRotated90}
              />

              {/* Isolated Interactive Crop Box + Live Watermark Overlay */}
              <CropInteractiveBox
                imageWidth={effectiveWidth}
                imageHeight={effectiveHeight}
                stageWidth={stageSize.width}
                containerRef={containerRef}
                onDragEnd={handleCropDragEnd}
              />
            </CropCameraStage>
          )}
        </div>
      </div>
    </div>
  );
}

export default CropWatermarkWorkspace;
