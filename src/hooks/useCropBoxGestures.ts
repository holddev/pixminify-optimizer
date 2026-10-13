import { useRef, useCallback } from "preact/hooks";
import type { NormalizedRect, AspectRatioPreset } from "../lib/stores/cropWatermarkStore";
import {
  resizeCropBox,
  ASPECT_RATIOS,
  type HandleDirection,
} from "../utils/cropGeometry";

interface UseCropBoxGesturesOptions {
  cropRect: NormalizedRect;
  aspectRatio: AspectRatioPreset;
  imageWidth: number;
  imageHeight: number;
  containerRef: { current: HTMLDivElement | null };
  onRectChange: (newRect: NormalizedRect) => void;
}

export function useCropBoxGestures({
  cropRect,
  aspectRatio,
  imageWidth,
  imageHeight,
  containerRef,
  onRectChange,
}: UseCropBoxGesturesOptions) {
  const activeHandleRef = useRef<HandleDirection | null>(null);
  const startPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startRectRef = useRef<NormalizedRect>(cropRect);
  const rafIdRef = useRef<number | null>(null);

  const handlePointerDown = useCallback(
    (handle: HandleDirection, e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const target = e.currentTarget as HTMLElement | null;
      if (target && target.setPointerCapture) {
        try {
          target.setPointerCapture(e.pointerId);
        } catch {
          // ignore potential pointer capture errors in some environments
        }
      }

      activeHandleRef.current = handle;
      startPointerRef.current = { x: e.clientX, y: e.clientY };
      startRectRef.current = { ...cropRect };

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (!activeHandleRef.current || !containerRef.current) return;

        const containerRect = containerRef.current.getBoundingClientRect();
        if (containerRect.width <= 0 || containerRect.height <= 0) return;

        const deltaPxX = moveEvent.clientX - startPointerRef.current.x;
        const deltaPxY = moveEvent.clientY - startPointerRef.current.y;

        const deltaNormX = deltaPxX / containerRect.width;
        const deltaNormY = deltaPxY / containerRect.height;

        const targetRatio = ASPECT_RATIOS[aspectRatio];
        const imageAspect = imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 1;

        if (rafIdRef.current) {
          cancelAnimationFrame(rafIdRef.current);
        }

        rafIdRef.current = requestAnimationFrame(() => {
          const nextRect = resizeCropBox(
            startRectRef.current,
            activeHandleRef.current!,
            deltaNormX,
            deltaNormY,
            targetRatio,
            imageAspect
          );
          onRectChange(nextRect);
        });
      };

      const onPointerUp = (upEvent: PointerEvent) => {
        if (target && target.releasePointerCapture) {
          try {
            target.releasePointerCapture(upEvent.pointerId);
          } catch {
            // ignore
          }
        }
        activeHandleRef.current = null;
        if (rafIdRef.current) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
    },
    [cropRect, aspectRatio, imageWidth, imageHeight, containerRef, onRectChange]
  );

  return {
    handlePointerDown,
  };
}
