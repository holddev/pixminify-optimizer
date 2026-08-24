import { useState, useLayoutEffect, useMemo, useEffect } from "preact/hooks";
import { useVirtualizer } from "./useVirtualizer";
import type { UploadedImage } from "../types";

export function useVirtualGrid(images: UploadedImage[]) {
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(1000);

  // Observe width changes without unnecessary re-renders
  useLayoutEffect(() => {
    if (!scrollElement) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(entry.contentRect.width);
        }
      }
    });

    observer.observe(scrollElement);
    setContainerWidth(scrollElement.clientWidth || 1000);
    return () => observer.disconnect();
  }, [scrollElement]);

  // Column count based on responsive width breakpoints
  const colCount = useMemo(() => {
    if (containerWidth < 480) return 3;
    if (containerWidth < 700) return 4;
    if (containerWidth < 950) return 5;
    return 6;
  }, [containerWidth]);

  // Chunk images into rows for grid virtualization
  const rows = useMemo(() => {
    const chunked: UploadedImage[][] = [];
    for (let i = 0; i < images.length; i += colCount) {
      chunked.push(images.slice(i, i + colCount));
    }
    return chunked;
  }, [images, colCount]);

  const estimatedRowHeight = Math.round(containerWidth / colCount) + 75;

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollElement,
    estimateSize: () => estimatedRowHeight,
    overscan: 3,
  });

  // Re-measure when column count changes
  useEffect(() => {
    rowVirtualizer.measure();
  }, [colCount, rowVirtualizer]);

  return {
    scrollElement,
    setScrollElement,
    rows,
    rowVirtualizer,
    colCount,
    estimatedRowHeight,
  };
}
