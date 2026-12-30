import { useState, useEffect, useRef } from "preact/hooks";
import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  type VirtualizerOptions,
} from "@tanstack/virtual-core";

export interface UseVirtualizerOptions<
  TScrollElement extends Element,
  TItemElement extends Element = Element
> extends Partial<VirtualizerOptions<TScrollElement, TItemElement>> {
  count: number;
  getScrollElement: () => TScrollElement | null;
  estimateSize: (index: number) => number;
}

/**
 * Observa únicamente los cambios en el eje principal del scroll (altura para listas
 * verticales, ancho para tiras horizontales). Evita re-renders por el eje secundario.
 */
const createAxisRectObserver =
  (horizontal: boolean) =>
  <T extends Element>(
    instance: Virtualizer<T, any>,
    cb: (rect: { width: number; height: number }) => void
  ) => {
    const element = instance.scrollElement;
    if (!element) return () => {};
    const targetWindow = instance.targetWindow;
    if (!targetWindow) return () => {};

    let prevPrimary = -1;

    const handler = (rect: { width: number; height: number }) => {
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      const primary = horizontal ? width : height;
      if (primary !== prevPrimary && primary > 0) {
        prevPrimary = primary;
        cb({ width, height });
      }
    };

    const initialRect = element.getBoundingClientRect();
    handler({ width: initialRect.width, height: initialRect.height });

    if (!targetWindow.ResizeObserver) return () => {};

    const observer = new targetWindow.ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry?.borderBoxSize?.[0]) {
        handler({
          width: entry.borderBoxSize[0].inlineSize,
          height: entry.borderBoxSize[0].blockSize,
        });
        return;
      }
      const rect = element.getBoundingClientRect();
      handler({ width: rect.width, height: rect.height });
    });

    observer.observe(element, { box: "border-box" });

    return () => {
      observer.disconnect();
    };
  };

const observeElementHeightOnly = createAxisRectObserver(false);
const observeElementWidthOnly = createAxisRectObserver(true);

export function useVirtualizer<
  TScrollElement extends Element,
  TItemElement extends Element = Element
>(options: UseVirtualizerOptions<TScrollElement, TItemElement>) {
  const [, setRerender] = useState({});
  const virtualizerRef = useRef<Virtualizer<TScrollElement, TItemElement> | null>(null);

  const resolvedOptions: VirtualizerOptions<TScrollElement, TItemElement> = {
    observeElementRect: options.horizontal
      ? observeElementWidthOnly
      : observeElementHeightOnly,
    observeElementOffset,
    scrollToFn: elementScroll,
    ...options,
    onChange: (instance, sync) => {
      setRerender({});
      options.onChange?.(instance, sync);
    },
  };

  if (!virtualizerRef.current) {
    virtualizerRef.current = new Virtualizer(resolvedOptions);
  }

  const virtualizer = virtualizerRef.current;
  virtualizer.setOptions(resolvedOptions);

  const scrollEl = options.getScrollElement();

  useEffect(() => {
    return virtualizer._didMount();
  }, [virtualizer, scrollEl]);

  useEffect(() => {
    virtualizer._willUpdate();
  });

  return virtualizer;
}
