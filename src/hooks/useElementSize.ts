import type { RefObject } from "preact";
import { useEffect, useState } from "preact/hooks";

export interface ElementSize {
  width: number;
  height: number;
}

/**
 * Tracks an element's `clientWidth` and `clientHeight` via `ResizeObserver`.
 * Pass `enabled = false` when the observed element is conditionally unmounted.
 */
export function useElementSize(
  ref: RefObject<HTMLElement>,
  initialSize: ElementSize = { width: 0, height: 0 },
  enabled: boolean = true
): ElementSize {
  const [size, setSize] = useState<ElementSize>(initialSize);

  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;

    const sync = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    };

    sync();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, enabled]);

  return size;
}
