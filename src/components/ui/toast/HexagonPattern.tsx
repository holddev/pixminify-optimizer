import type { ToastVariant } from "../../../lib/toastStore";

interface HexagonPatternProps {
  variant: ToastVariant;
}

const COLOR_MAP: Record<ToastVariant, { stroke: string; node: string }> = {
  success: {
    stroke: "var(--color-primary)",
    node: "var(--color-primary)",
  },
  loading: {
    stroke: "var(--color-loading)",
    node: "var(--color-loading)",
  },
  warning: {
    stroke: "var(--color-warning)",
    node: "var(--color-warning)",
  },
  info: {
    stroke: "var(--color-info)",
    node: "var(--color-info)",
  },
  error: {
    stroke: "var(--color-destructive)",
    node: "var(--color-destructive)",
  },
};

export function HexagonPattern({ variant }: HexagonPatternProps) {
  const colors = COLOR_MAP[variant] || COLOR_MAP.info;

  return (
    <div class="absolute right-0 top-0 bottom-0 w-[55%] pointer-events-none overflow-hidden opacity-90 select-none [mask-image:linear-gradient(to_right,transparent_0%,black_35%)]">
      <svg class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id={`honeycomb-${variant}`}
            width="56"
            height="96"
            patternUnits="userSpaceOnUse"
          >
            {/* Contiguous hexagonal grid — 0 gap between panels */}
            <path
              d="M28 0 L56 16 V48 L28 64 L0 48 V16 Z M0 48 L28 64 V96 L0 112 M56 48 L28 64 V96 L56 112"
              fill="none"
              stroke={colors.stroke}
              stroke-opacity="0.25"
              stroke-width="2.5"
            />
            {/* Vertices / glowing nodes */}
            <circle cx="28" cy="4" r="2.5" fill={colors.node} fill-opacity="0.9" class="animate-pulse" />
            <circle cx="28" cy="64" r="2" fill={colors.node} fill-opacity="0.8" />
            <circle cx="0" cy="48" r="2" fill={colors.node} fill-opacity="0.6" />
            <circle cx="56" cy="48" r="2" fill={colors.node} fill-opacity="0.7" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#honeycomb-${variant})`} />
      </svg>
    </div>
  );
}
