import { useState, useMemo, useCallback } from "preact/hooks";
import { useVirtualizer } from "../../../../hooks/useVirtualizer";
import { BatchListItem } from "./BatchListItem";
import type { UploadedImage, OutputFormat, BatchRenameSettings } from "../../../../types";

interface VirtualizedListProps {
  images: UploadedImage[];
  targetFormat: OutputFormat;
  renameSettings: BatchRenameSettings;
  columns: 1 | 2;
  activeId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

export function VirtualizedList({
  images,
  targetFormat,
  renameSettings,
  columns,
  activeId,
  onSelect,
  onRemove,
}: VirtualizedListProps) {
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const getScrollElement = useCallback(() => scrollElement, [scrollElement]);
  const estimateSize = useCallback(() => 50, []);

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
    gap: 5,
    overscan: 6,
  });

  const virtualRows = rowVirtualizer.getVirtualItems();

  const gridClass =
    columns === 1
      ? "grid gap-2 h-full grid-cols-1"
      : "grid gap-2 h-full grid-cols-1 md:grid-cols-2";

  return (
    <div
      ref={setScrollElement}
      class="flex-1 min-h-0 overflow-y-auto pr-1 custom-scrollbar pb-6 overscroll-contain touch-pan-y"
    >
      {images.length > 0 && scrollElement && (
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize() || (rows.length * 50 + Math.max(0, rows.length - 1) * 5)}px`,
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
                      isSelected={activeId === img.id}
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
