/**
 * Format bytes to human-readable string (B, KB, MB)
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Format percentage difference with explicit sign (+ / -)
 */
export function formatPercent(percent: number): string {
  if (percent > 0) return `+${percent}%`;
  return `${percent}%`;
}

/**
 * Signed percent change between two byte sizes.
 * Negative means the result is smaller (saved), positive means it grew.
 * Returns `undefined` when the change cannot be computed.
 */
export function calculatePercentChange(
  originalBytes: number | undefined,
  compressedBytes: number | undefined
): number | undefined {
  if (
    originalBytes === undefined ||
    compressedBytes === undefined ||
    originalBytes <= 0
  ) {
    return undefined;
  }
  const raw = ((compressedBytes - originalBytes) / originalBytes) * 100;
  return Number(raw.toFixed(1));
}

/**
 * Parse a formatted percent text (e.g. `"-45.2%"`, `"+12%"`) back to a number.
 */
export function parsePercentChange(text: string | undefined): number | undefined {
  if (!text) return undefined;
  const value = parseFloat(text.replace(/[%\s]/g, ""));
  return Number.isNaN(value) ? undefined : value;
}

export interface CompressionStatsInput {
  originalBytes?: number;
  compressedBytes?: number;
  originalSize?: number | string;
  compressedSize?: number | string;
  originalSizeText?: string;
  compressedSizeText?: string;
  /** Signed percent change: negative = saved, positive = increased. */
  savedPercent?: number;
  savedPercentText?: string;
  isIncrease?: boolean;
}

export interface CompressionStats {
  hasData: boolean;
  originalText: string;
  compressedText: string;
  /** Signed percent change: negative = saved, positive = increased. */
  percentChange: number | undefined;
  isIncrease: boolean;
  /** Absolute value of the percent change. */
  savingsPercent: number;
}

/**
 * Single source of truth for before/after compression comparisons.
 * Resolves numeric bytes first, then falls back to pre-formatted texts.
 */
export function resolveCompressionStats(
  input: CompressionStatsInput
): CompressionStats {
  const rawOriginal =
    input.originalBytes ??
    (typeof input.originalSize === "number" ? input.originalSize : undefined);
  const rawCompressed =
    input.compressedBytes ??
    (typeof input.compressedSize === "number"
      ? input.compressedSize
      : undefined);

  const originalText =
    rawOriginal !== undefined
      ? formatBytes(rawOriginal)
      : (typeof input.originalSize === "string"
          ? input.originalSize
          : input.originalSizeText) || "";

  const compressedText =
    rawCompressed !== undefined
      ? formatBytes(rawCompressed)
      : (typeof input.compressedSize === "string"
          ? input.compressedSize
          : input.compressedSizeText) || "";

  const percentChange =
    input.savedPercent ??
    calculatePercentChange(rawOriginal, rawCompressed) ??
    parsePercentChange(input.savedPercentText);

  const isIncrease =
    input.isIncrease ??
    (percentChange !== undefined ? percentChange > 0 : false);

  return {
    hasData: Boolean(
      originalText || compressedText || percentChange !== undefined
    ),
    originalText,
    compressedText,
    percentChange,
    isIncrease,
    savingsPercent:
      percentChange !== undefined ? Math.abs(percentChange) : 0,
  };
}
