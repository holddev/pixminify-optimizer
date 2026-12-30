import { useState, useRef, useEffect, useCallback } from "preact/hooks";
import type { CompareActiveTool } from "./useCompareCanvasTools";

interface UseCompareGesturesOptions {
  initialSliderPos?: number;
  initialZoom?: number;
  activeTool?: CompareActiveTool;
  /** Bloquea zoom/pan y restablece la vista a la imagen original */
  disabled?: boolean;
  /** false in "cutout" mode: the comparison slider stays fully disabled. */
  comparisonEnabled?: boolean;
}

export function useCompareGestures({
  initialSliderPos = 50,
  initialZoom = 1,
  activeTool = "none",
  disabled = false,
  comparisonEnabled = true,
}: UseCompareGesturesOptions = {}) {
  // states used for initial render
  const [sliderPos, setSliderPos] = useState(initialSliderPos);
  const [zoom, setZoom] = useState(initialZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanningState, setIsPanningState] = useState(false);
  const [isSliderDragging, setIsSliderDragging] = useState(false);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const isSpacePressedRef = useRef(false);
  isSpacePressedRef.current = isSpacePressed;

  // Spacebar panning listener (Photoshop/Figma standard)
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        e.code === "Space" &&
        !e.repeat &&
        !target?.matches("input, textarea, select, button, a, [contenteditable='true']")
      ) {
        e.preventDefault();
        setIsSpacePressed(true);
        isSpacePressedRef.current = true;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpacePressed(false);
        isSpacePressedRef.current = false;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [disabled]);

  const containerRef = useRef<HTMLDivElement>(null);

  // High-frequency live references
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const sliderPosRef = useRef(sliderPos);
  sliderPosRef.current = sliderPos;

  // Track whether a rAF is already scheduled
  const rafId = useRef<number | null>(null);

  // Active pointers map (pointerId -> { x, y })
  const activePointers = useRef<Map<number, { x: number; y: number }>>(new Map());

  // Gesture mode: "none" | "pan" | "slider" | "pinch"
  const gestureMode = useRef<"none" | "pan" | "slider" | "pinch">("none");

  // Pan tracking refs
  const panStart = useRef({ x: 0, y: 0 });
  const initialPan = useRef({ x: 0, y: 0 });

  // Pinch-to-zoom tracking refs
  const pinchStartDist = useRef(0);
  const pinchStartZoom = useRef(1);
  const pinchStartCenter = useRef({ x: 0, y: 0 });
  const pinchStartPan = useRef({ x: 0, y: 0 });

  // Double tap detection
  const lastTapTime = useRef(0);

  /**
   * Applies CSS variables directly to the container DOM element.   
   */
  const applyCssVariables = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const containerWidth = rect.width || 1;
    const currentZoom = zoomRef.current;
    const currentPan = panRef.current;
    const currentSliderPos = sliderPosRef.current;

    // 1. Position of the drag handle in screen pixels relative to container left
    const handlePixelX = (currentSliderPos / 100) * containerWidth;

    // 2. Visual bounds of the scaled/translated image inside the container
    const imageVisualLeft = (containerWidth / 2) * (1 - currentZoom) + currentPan.x;
    const imageVisualWidth = containerWidth * currentZoom;

    // 3. Exact local clip percentage inside the scaled image coordinate space 
    let localClipPercent = currentSliderPos;
    if (imageVisualWidth > 0) {
      const rawPercent = ((handlePixelX - imageVisualLeft) / imageVisualWidth) * 100;
      localClipPercent = Math.max(0, Math.min(100, rawPercent));
    }

    container.style.setProperty("--slider-pos", `${currentSliderPos}%`);
    container.style.setProperty("--clip-pos", `${localClipPercent}%`);
    container.style.setProperty("--pan-x", `${currentPan.x}px`);
    container.style.setProperty("--pan-y", `${currentPan.y}px`);
    container.style.setProperty("--zoom", `${currentZoom}`);
  }, []);

  const requestUpdate = useCallback(() => {
    if (rafId.current !== null) return;
    rafId.current = requestAnimationFrame(() => {
      rafId.current = null;
      applyCssVariables();
    });
  }, [applyCssVariables]);

  // Initial and reactive synchronization on state changes
  useEffect(() => {
    applyCssVariables();
  }, [zoom, pan, sliderPos, applyCssVariables]);

  // Clean up any pending animation frames on unmount
  useEffect(() => {
    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
      }
    };
  }, []);

  // Recalculate CSS variables whenever container resizes
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      requestUpdate();
    });

    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, [requestUpdate]);

  // ── Zoom Actions ─────────────────────────
  const zoomIn = () => {
    const nextZoom = Math.min(5, Number((zoomRef.current + 0.25).toFixed(2)));
    zoomRef.current = nextZoom;
    setZoom(nextZoom);
    requestUpdate();
  };

  const zoomOut = () => {
    const nextZoom = Math.max(0.5, Number((zoomRef.current - 0.25).toFixed(2)));
    zoomRef.current = nextZoom;
    setZoom(nextZoom);
    requestUpdate();
  };

  const resetView = () => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    sliderPosRef.current = 50;
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSliderPos(50);
    requestUpdate();
  };

  // ── Scroll Wheel Zoom (Centered) ─────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (disabled) return;
      e.preventDefault();
      const zoomFactor = 0.15;
      const direction = e.deltaY < 0 ? 1 : -1;
      const nextZoom = Math.max(
        0.5,
        Math.min(5, Number((zoomRef.current + direction * zoomFactor).toFixed(2)))
      );
      zoomRef.current = nextZoom;
      setZoom(nextZoom);
      requestUpdate();
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      container.removeEventListener("wheel", handleWheel);
    };
  }, [requestUpdate, disabled]);

  // ── Multi-Touch & Pointer Drag Handlers ──
  const onPointerDown = (e: PointerEvent) => {
    if (disabled) return;
    // Ignore clicks on control overlays / buttons / toolbars
    const target = e.target as HTMLElement | null;
    if (target && (target.closest("button") || target.closest("[data-no-brush]"))) {
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    // Check if touching near or on the comparison slider
    const isSliderElement = Boolean(
      target?.closest(".slider-drag-handle") ||
      target?.closest(".slider-drag-line")
    );

    const rect = container.getBoundingClientRect();
    const touchX = e.clientX - rect.left;
    const currentSliderPixelX = (sliderPosRef.current / 100) * rect.width;
    // Hit tolerance around slider
    const isNearSlider = Math.abs(touchX - currentSliderPixelX) <= 28;

    // 1. Comparison slider ALWAYS has top priority regardless of active tool!
    //    But only in split mode; in cutout mode there is no divider to grab.
    if (comparisonEnabled && (isSliderElement || isNearSlider)) {
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        container.setPointerCapture(e.pointerId);
      } catch (_) { }

      gestureMode.current = "slider";
      setIsSliderDragging(true);
      setIsPanningState(false);
      const pct = Math.max(0, Math.min(100, (touchX / rect.width) * 100));
      sliderPosRef.current = pct;
      requestUpdate();
      return;
    }

    // 2. Middle-click, Spacebar held, Touch, or Hand tool ("none"):
    const isMiddleClick = e.button === 1;
    const isSpacePan = isSpacePressedRef.current;
    const isHandMode = activeTool === "none";

    // If a tool (Gotero / Borrador / Restaurar) is active, left-click is reserved for the tool!
    if (!isHandMode && !isSpacePan && !isMiddleClick && e.pointerType !== "touch") {
      return;
    }

    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    try {
      container.setPointerCapture(e.pointerId);
    } catch (_) { }

    const pts = Array.from(activePointers.current.values());

    if (pts.length === 1) {
      // Double-tap detection for quick zoom / reset
      const now = Date.now();
      if (now - lastTapTime.current < 300) {
        if (zoomRef.current !== 1 || panRef.current.x !== 0 || panRef.current.y !== 0) {
          resetView();
        } else {
          zoomRef.current = 2;
          setZoom(2);
          requestUpdate();
        }
        lastTapTime.current = 0;
        activePointers.current.delete(e.pointerId);
        gestureMode.current = "none";
        setIsPanningState(false);
        setIsSliderDragging(false);
        return;
      }
      lastTapTime.current = now;

      gestureMode.current = "pan";
      setIsPanningState(true);
      setIsSliderDragging(false);
      panStart.current = { x: e.clientX, y: e.clientY };
      initialPan.current = { ...panRef.current };
    } else if (pts.length >= 2) {
      // 2 fingers: Pinch to zoom & midpoint pan
      gestureMode.current = "pinch";
      setIsSliderDragging(false);
      setIsPanningState(true);

      const p1 = pts[0];
      const p2 = pts[1];
      pinchStartDist.current = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      pinchStartZoom.current = zoomRef.current;
      pinchStartCenter.current = {
        x: (p1.x + p2.x) / 2,
        y: (p1.y + p2.y) / 2,
      };
      pinchStartPan.current = { ...panRef.current };
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (disabled) return;
    if (!activePointers.current.has(e.pointerId)) return;
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const container = containerRef.current;
    if (!container) return;

    const pts = Array.from(activePointers.current.values());

    if (gestureMode.current === "pinch" && pts.length >= 2) {
      const p1 = pts[0];
      const p2 = pts[1];
      const currentDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);

      if (pinchStartDist.current > 0) {
        const scale = currentDist / pinchStartDist.current;
        const nextZoom = Math.max(
          0.5,
          Math.min(5, Number((pinchStartZoom.current * scale).toFixed(2)))
        );
        zoomRef.current = nextZoom;

        // Smooth translation along with the two fingers' midpoint
        const currentCenter = {
          x: (p1.x + p2.x) / 2,
          y: (p1.y + p2.y) / 2,
        };
        const deltaX = currentCenter.x - pinchStartCenter.current.x;
        const deltaY = currentCenter.y - pinchStartCenter.current.y;

        panRef.current = {
          x: Math.round(pinchStartPan.current.x + deltaX),
          y: Math.round(pinchStartPan.current.y + deltaY),
        };

        requestUpdate();
      }
    } else if (gestureMode.current === "slider" && pts.length === 1) {
      const rect = container.getBoundingClientRect();
      const deltaX = e.clientX - rect.left;
      const pct = Math.max(0, Math.min(100, (deltaX / rect.width) * 100));
      sliderPosRef.current = pct;
      requestUpdate();
    } else if (gestureMode.current === "pan" && pts.length === 1) {
      const deltaX = e.clientX - panStart.current.x;
      const deltaY = e.clientY - panStart.current.y;
      panRef.current = {
        x: Math.round(initialPan.current.x + deltaX),
        y: Math.round(initialPan.current.y + deltaY),
      };
      requestUpdate();
    }
  };

  const handlePointerEnd = (e: PointerEvent) => {
    const container = containerRef.current;
    if (container) {
      try {
        container.releasePointerCapture(e.pointerId);
      } catch (_) { }
    }

    activePointers.current.delete(e.pointerId);
    const remaining = Array.from(activePointers.current.values());

    if (remaining.length === 1) {
      // Transition from 2-finger pinch back to 1-finger pan without jump
      gestureMode.current = "pan";
      setIsSliderDragging(false);
      setIsPanningState(true);
      panStart.current = { x: remaining[0].x, y: remaining[0].y };
      initialPan.current = { ...panRef.current };
    } else if (remaining.length === 0) {
      gestureMode.current = "none";
      setIsPanningState(false);
      setIsSliderDragging(false);

      // Commit consolidated values to Preact state for auxiliary components (Zoom counter, etc.)
      setSliderPos(sliderPosRef.current);
      setZoom(zoomRef.current);
      setPan({ ...panRef.current });
      requestUpdate();
    }
  };

  return {
    sliderPos,
    setSliderPos,
    zoom,
    pan,
    isPanningState,
    isSliderDragging,
    isSpacePressed,
    containerRef,
    zoomIn,
    zoomOut,
    resetView,
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
    },
  };
}

