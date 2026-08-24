import { signal, Signal } from "@preact/signals";
import type { BatchProgressState, ProcessedImageResult } from "../../types";

export type BatchItemStatus = "waiting" | "processing" | "done" | "error";

// ── Global Batch Progress & Execution State ───
export const batchProgress = signal<BatchProgressState>({
  processed: 0,
  total: 0,
  isProcessing: false,
  isComplete: false,
});

export const batchProcessedFiles = signal<ProcessedImageResult[]>([]);
export const batchStartTime = signal<number | null>(null);
export const batchSoundEnabled = signal<boolean>(false);
export const batchCancelled = signal<boolean>(false);
export const batchResultsCount = signal(0);

// ── Fine-grained per-item state (Individual Signals) ──
const itemStatusSignals = new Map<string, Signal<BatchItemStatus>>();
const itemResultSignals = new Map<string, Signal<ProcessedImageResult | null>>();

export function getItemStatusSignal(id: string): Signal<BatchItemStatus> {
  let sig = itemStatusSignals.get(id);
  if (!sig) {
    sig = signal<BatchItemStatus>("waiting");
    itemStatusSignals.set(id, sig);
  }
  return sig;
}

// ---- Non-reactive snapshot — for use inside handlers, not during rendering ----
export function getItemResultSignal(id: string): Signal<ProcessedImageResult | null> {
  let sig = itemResultSignals.get(id);
  if (!sig) {
    sig = signal<ProcessedImageResult | null>(null);
    itemResultSignals.set(id, sig);
  }
  return sig;
}

export function hasItemResult(id: string): boolean {
  return itemResultSignals.get(id)?.value != null;
}

export function getAllResults(): ProcessedImageResult[] {
  const out: ProcessedImageResult[] = [];
  itemResultSignals.forEach((sig) => {
    if (sig.value) out.push(sig.value);
  });
  return out;
}

// Update individual signal directly
export function setItemStatus(id: string, status: BatchItemStatus) {
  getItemStatusSignal(id).value = status;
}

export function setItemResult(id: string, result: ProcessedImageResult) {
  const sig = getItemResultSignal(id);
  const isNew = sig.value === null;
  sig.value = result;
  if (isNew) batchResultsCount.value++;
}

// Rollback any items currently in "processing" back to "waiting" on STOP
export function rollbackProcessingItems() {
  itemStatusSignals.forEach((sig) => {
    if (sig.value === "processing") sig.value = "waiting";
  });
}

// Reset to "waiting" only items without results
export function prepareResumeBatch(ids: string[]) {
  ids.forEach((id) => {
    if (!hasItemResult(id)) {
      const sig = getItemStatusSignal(id);
      if (sig.value !== "waiting") sig.value = "waiting";
    }
  });
}

// Reset all items and counters
export function resetAllItemsForRestart(ids: string[]) {
  ids.forEach((id) => {
    getItemStatusSignal(id).value = "waiting";
    getItemResultSignal(id).value = null;
  });
  batchResultsCount.value = 0;
}

// Cleanup memory when an image is deleted from the workspace
export function disposeItemSignals(id: string) {
  itemStatusSignals.delete(id);
  itemResultSignals.delete(id);
}
