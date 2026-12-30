import { useRef, useCallback, useEffect } from "preact/hooks";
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
  onDragEnd?: (finalRect: NormalizedRect) => void;
}

export function useCropBoxGestures(options: UseCropBoxGesturesOptions) {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const activeHandleRef = useRef<HandleDirection | null>(null);
  const startPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startRectRef = useRef<NormalizedRect>(options.cropRect);
  const latestRectRef = useRef<NormalizedRect>(options.cropRect);
  const hasMovedRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Ensure window listeners & rAF are released if unmounted mid-drag
  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const handlePointerDown = useCallback(
    (handle: HandleDirection, e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Release any previous stuck drag state
      cleanupRef.current?.();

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
      startRectRef.current = { ...optionsRef.current.cropRect };
      latestRectRef.current = { ...optionsRef.current.cropRect };
      hasMovedRef.current = false;

      const onPointerMove = (moveEvent: PointerEvent) => {
        const { containerRef, aspectRatio, imageWidth, imageHeight, onRectChange } =
          optionsRef.current;
        if (!activeHandleRef.current || !containerRef.current) return;

        const containerRect = containerRef.current.getBoundingClientRect();
        if (containerRect.width <= 0 || containerRect.height <= 0) return;

        const dx = moveEvent.clientX - startPointerRef.current.x;
        const dy = moveEvent.clientY - startPointerRef.current.y;
        if (!hasMovedRef.current && Math.hypot(dx, dy) < 2) return;
        hasMovedRef.current = true;

        const deltaNormX = dx / containerRect.width;
        const deltaNormY = dy / containerRect.height;

        const targetRatio = ASPECT_RATIOS[aspectRatio];
        const imageAspect =
          imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 1;

        const currentHandle = activeHandleRef.current;
        const nextRect = resizeCropBox(
          startRectRef.current,
          currentHandle,
          deltaNormX,
          deltaNormY,
          targetRatio,
          imageAspect
        );
        latestRectRef.current = nextRect;

        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
        }

        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = null;
          onRectChange(latestRectRef.current);
        });
      };

      const cleanup = (pointerId?: number, commitDragEnd: boolean = false) => {
        if (pointerId !== undefined && target && target.releasePointerCapture) {
          try {
            target.releasePointerCapture(pointerId);
          } catch {
            // ignore
          }
        }
        const didMove = hasMovedRef.current;
        const finalRect = latestRectRef.current;

        activeHandleRef.current = null;
        hasMovedRef.current = false;

        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
          if (didMove) {
            optionsRef.current.onRectChange(finalRect);
          }
        }

        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        cleanupRef.current = null;

        if (commitDragEnd && didMove) {
          optionsRef.current.onDragEnd?.(finalRect);
        }
      };

      const onPointerUp = (upEvent: PointerEvent) => {
        cleanup(upEvent.pointerId, true);
      };

      cleanupRef.current = () => cleanup(undefined, false);

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
    },
    []
  );

  return {
    handlePointerDown,
  };
}
