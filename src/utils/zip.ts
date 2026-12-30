import { downloadZip } from "client-zip";

export interface ZipEntry {
  name: string;
  input: Blob | File | Response | ArrayBuffer | Uint8Array;
  lastModified?: Date;
}

/**
 * Packs the given files/blobs into a zip archive using client-zip in streaming mode
 * and triggers a client-side download without freezing the UI or accumulating memory.
 */
export async function downloadFilesAsZip(
  entries: ZipEntry[] | Iterable<ZipEntry> | AsyncIterable<ZipEntry>,
  zipFilename: string = "pixminify-batch.zip"
): Promise<void> {
  const blob = await downloadZip(entries).blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = zipFilename.endsWith(".zip") ? zipFilename : `${zipFilename}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
