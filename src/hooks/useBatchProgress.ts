import { useMemo } from "preact/hooks";
import { batchProgress, batchStartTime } from "../lib/stores/index";

export function useBatchProgress(total: number) {
  const progress = batchProgress.value;
  const processedCount = progress.processed;
  const isProcessing = progress.isProcessing;
  const isComplete = progress.isComplete;
  const startTime = batchStartTime.value;

  const etaText = useMemo(() => {
    if (!isProcessing || !startTime || processedCount === 0) {
      return null;
    }

    const elapsedMs = performance.now() - startTime;
    const msPerItem = elapsedMs / processedCount;
    const remaining = total - processedCount;

    if (remaining <= 0) return "< 1s";

    const sec = Math.ceil((msPerItem * remaining) / 1000);
    if (sec < 60) return `~${sec}s`;

    const min = Math.floor(sec / 60);
    const remSec = sec % 60;
    return `~${min}m ${remSec}s`;
  }, [isProcessing, processedCount, total, startTime]);

  return {
    progress,
    processedCount,
    isProcessing,
    isComplete,
    etaText,
  };
}
