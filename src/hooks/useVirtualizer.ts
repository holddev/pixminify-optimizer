import { useState, useEffect, useRef } from "preact/hooks";
import {
  Virtualizer,
  elementScroll,
  observeElementRect,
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

export function useVirtualizer<
  TScrollElement extends Element,
  TItemElement extends Element = Element
>(options: UseVirtualizerOptions<TScrollElement, TItemElement>) {
  const [, setRerender] = useState({});
  const virtualizerRef = useRef<Virtualizer<TScrollElement, TItemElement> | null>(null);

  const resolvedOptions: VirtualizerOptions<TScrollElement, TItemElement> = {
    observeElementRect,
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

  useEffect(() => {
    return virtualizer._didMount();
  }, [virtualizer, options.getScrollElement()]);

  useEffect(() => {
    virtualizer._willUpdate();
  });

  return virtualizer;
}
