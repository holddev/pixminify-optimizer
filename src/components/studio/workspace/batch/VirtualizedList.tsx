import { useState, useMemo, useCallback } from "preact/hooks";
import { useVirtualizer } from "../../../../hooks/useVirtualizer";
import { BatchListItem } from "./BatchListItem";
import type {
  UploadedImage,
  OutputFormat,
  BatchRenameSettings,
} from "../../../../types";

interface VirtualizedListProps {
  images: UploadedImage[];
  targetFormat: OutputFormat;
  renameSettings: BatchRenameSettings;
  columns: 1 | 2;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

const ROW_HEIGHT = 56;

export function VirtualizedList({
  images,
  targetFormat,
  renameSettings,
  columns,
  onSelect,
  onRemove,
}: VirtualizedListProps) {
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const getScrollElement = useCallback(() => scrollElement, [scrollElement]);
  const estimateSize = useCallback(() => ROW_HEIGHT, []);

  // Group images into rows of 1 or 2 items
  const rows = useMemo(() => {
    if (columns === 1) {
      return images.map((img) => [img]);
    }
    const chunked: UploadedImage[][] = [];
    for (let i = 0; i < images.length; i += 2) {
      chunked.push(images.slice(i, i + 2));
    }
    return chunked;
  }, [images, columns]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement,
    estimateSize,
    gap: 0,
    overscan: 8,
  });

  const virtualRows = rowVirtualizer.getVirtualItems();

  const gridClass =
    columns === 1
      ? "grid h-full grid-cols-1"
      : "grid h-full grid-cols-1 md:grid-cols-2 md:divide-x md:divide-white/[0.045]";

  return (
    <div
      ref={setScrollElement}
      class="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain touch-pan-y"
    >
      {images.length > 0 && scrollElement && (
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize() || rows.length * ROW_HEIGHT}px`,
            width: "100%",
            position: "relative",
          }}
        >
          {virtualRows.map((virtualRow) => {
            const rowItems = rows[virtualRow.index];
            if (!rowItems || rowItems.length === 0) return null;

            return (
              <div
                key={virtualRow.key}
                data-index={virtualRow.index}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${virtualRow.start}px)`,
                  height: `${virtualRow.size}px`,
                  contain: "layout paint",
                }}
              >
                <div class={gridClass}>
                  {rowItems.map((img) => (
                    <BatchListItem
                      key={img.id}
                      image={img}
                      targetFormat={targetFormat}
                      renameSettings={renameSettings}
                      columns={columns}
                      onSelect={onSelect}
                      onRemove={onRemove}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default VirtualizedList;
