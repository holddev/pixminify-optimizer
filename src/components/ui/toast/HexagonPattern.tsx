import type { ToastVariant } from "../../../lib/toastStore";

interface HexagonPatternProps {
  variant: ToastVariant;
}

export function HexagonPattern({ variant }: HexagonPatternProps) {
  const strokeColor =
    variant === "success"
      ? "rgba(20, 184, 166, 0.28)"
      : variant === "loading"
        ? "rgba(6, 182, 212, 0.28)"
        : variant === "warning"
          ? "rgba(245, 158, 11, 0.28)"
          : "rgba(244, 63, 94, 0.28)";

  const nodeColor =
    variant === "success"
      ? "#2DD4BF"
      : variant === "loading"
        ? "#38BDF8"
        : variant === "warning"
          ? "#FBBF24"
          : "#FB7185";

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
              stroke={strokeColor}
              stroke-width="2.5"
            />
            {/* Vertices / glowing nodes */}
            <circle cx="28" cy="4" r="2.5" fill={nodeColor} class="animate-pulse" />
            <circle cx="28" cy="64" r="2" fill={nodeColor} opacity="0.8" />
            <circle cx="0" cy="48" r="2" fill={nodeColor} opacity="0.6" />
            <circle cx="56" cy="48" r="2" fill={nodeColor} opacity="0.7" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#honeycomb-${variant})`} />
      </svg>
    </div>
  );
}
