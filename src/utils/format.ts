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
