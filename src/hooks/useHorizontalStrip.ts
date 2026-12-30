import { useState, useEffect, useCallback } from "preact/hooks";
import { useVirtualizer } from "./useVirtualizer";

export interface UseHorizontalStripOptions {
  count: number;
  mobileItemWidth: number;
  desktopItemWidth: number;
  mobileGap?: number;
  desktopGap?: number;
  overscan?: number;
  paddingStart?: number;
  paddingEnd?: number;
}

/**
 * Reusable horizontally-virtualized strip built on top of `useVirtualizer`.
 * Handles responsive `sm:` (640px) item dimensions, re-measurement on
 * breakpoint changes, and non-passive mouse-wheel horizontal scrolling.
 */
export function useHorizontalStrip({
  count,
  mobileItemWidth,
  desktopItemWidth,
  mobileGap = 8,
  desktopGap = 10,
  overscan = 4,
  paddingStart = 0,
  paddingEnd = 0,
}: UseHorizontalStripOptions) {
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 640 : true
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 640px)");
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Native non-passive wheel listener converts vertical wheel into horizontal scroll
  useEffect(() => {
    if (!scrollElement) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      if (scrollElement.scrollWidth <= scrollElement.clientWidth) return;
      e.preventDefault();
      scrollElement.scrollLeft += e.deltaY;
    };
    scrollElement.addEventListener("wheel", onWheel, { passive: false });
    return () => scrollElement.removeEventListener("wheel", onWheel);
  }, [scrollElement]);

  const itemWidth = isDesktop ? desktopItemWidth : mobileItemWidth;
  const gap = isDesktop ? desktopGap : mobileGap;

  const getScrollElement = useCallback(() => scrollElement, [scrollElement]);
  const estimateSize = useCallback(() => itemWidth, [itemWidth]);

  const virtualizer = useVirtualizer({
    horizontal: true,
    count,
    getScrollElement,
    estimateSize,
    gap,
    overscan,
    paddingStart,
    paddingEnd,
  });

  // Recompute cached item offsets whenever the breakpoint changes card width
  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, itemWidth, gap]);

  const fallbackTotal =
    count > 0
      ? count * itemWidth + Math.max(0, count - 1) * gap + paddingStart + paddingEnd
      : 0;

  return {
    scrollRef: setScrollElement,
    virtualItems: scrollElement ? virtualizer.getVirtualItems() : [],
    totalSize: virtualizer.getTotalSize() || fallbackTotal,
  };
}
