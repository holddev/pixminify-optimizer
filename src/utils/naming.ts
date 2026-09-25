import type { OutputFormat } from "../types/compressor";

export interface BatchRenameOptions {
  search: string;
  replace: string;
  caseSensitive?: boolean;
}

/**
 * Resolves the final file extension corresponding to an OutputFormat
 */
export function getExtensionForFormat(format: OutputFormat, originalFilename: string): string {
  if (format === "original") {
    const ext = originalFilename.split(".").pop();
    return ext ? ext.toLowerCase() : "jpg";
  }
  if (format === "oxipng") return "png";
  return format;
}

/**
 * Generates the transformed filename applying Find & Replace and new extension.
 */
export function generateBatchFilename(
  originalFilename: string,
  targetFormat: OutputFormat,
  options: Partial<BatchRenameOptions> = {}
): string {
  const lastDotIndex = originalFilename.lastIndexOf(".");
  const baseName = lastDotIndex !== -1 ? originalFilename.slice(0, lastDotIndex) : originalFilename;

  let transformedName = baseName;

  if (options.search && options.search.length > 0) {
    if (options.caseSensitive) {
      transformedName = transformedName.split(options.search).join(options.replace ?? "");
    } else {
      const escaped = options.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "gi");
      transformedName = transformedName.replace(regex, options.replace ?? "");
    }
  }

  const ext = getExtensionForFormat(targetFormat, originalFilename);
  return `${transformedName || "image"}.${ext}`;
}
