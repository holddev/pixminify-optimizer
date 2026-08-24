import { signal } from "@preact/signals";
import type { BatchSettings, BatchRenameSettings } from "../../types";

// Batch settings store for batch processing of images.
export const batchSettings = signal<BatchSettings>({
  rename: {
    search: "",
    replace: "",
    caseSensitive: false,
  },
  zipFilename: "pixminify",
});

export function updateBatchSetting<K extends keyof BatchSettings>(
  key: K,
  value: BatchSettings[K]
) {
  batchSettings.value = { ...batchSettings.value, [key]: value };
}

export function updateBatchRenameSetting<K extends keyof BatchRenameSettings>(
  key: K,
  value: BatchRenameSettings[K]
) {
  batchSettings.value = {
    ...batchSettings.value,
    rename: {
      ...batchSettings.value.rename,
      [key]: value,
    },
  };
}
