/**
 * Dedicated Web Worker for high-quality edge & foreground color refinement.
 *
 * Message contract:
 *   In:  { jobId, imageData, source: 'sam' | 'imgly', maskBuffer, params }
 *   Out: { jobId, rgba, bbox, timings, objectAlpha? }
 *        (transferred: `rgba.data.buffer`, `objectAlpha.buffer`)
 *
 * Cancellation by obsolescence:
 *   Tracks `latestJobId` across sub-millisecond MessageChannel yields between
 *   pipeline steps. Whenever a newer `jobId` arrives while a job is running,
 *   the obsolete job aborts cleanly without posting stale results.
 */

import type {
  RefineJobMessage,
  RefineWorkerOutMessage,
} from "./refine.protocol";
import {
  mergeRefineParams,
  runImglyPipeline,
  runSamPipeline,
} from "./refine/pipelines";

let latestJobId: string | null = null;
let activeQueue: Promise<void> = Promise.resolve();

function postOut(
  message: RefineWorkerOutMessage,
  transfer: Transferable[] = []
): void {
  (
    self as unknown as {
      postMessage: (msg: unknown, transfer?: Transferable[]) => void;
    }
  ).postMessage(message, transfer);
}

/**
 * Yields to the worker event loop in < 0.1 ms via MessageChannel so incoming
 * newer `jobId` messages can update `latestJobId` mid-pipeline.
 */
function yieldToEventQueue(): Promise<void> {
  if (typeof MessageChannel === "undefined") {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      channel.port2.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}

async function processJob(job: RefineJobMessage): Promise<void> {
  const { jobId, source } = job;
  if (jobId !== latestJobId) {
    postOut({ jobId, error: "Superseded by newer job", cancelled: true });
    return;
  }

  const params = mergeRefineParams(job.params);
  const shouldAbort = async (): Promise<boolean> => {
    await yieldToEventQueue();
    return jobId !== latestJobId;
  };

  try {
    const result =
      source === "sam"
        ? await runSamPipeline(job, params, shouldAbort)
        : await runImglyPipeline(job, params, shouldAbort);

    if (!result || jobId !== latestJobId) {
      postOut({ jobId, error: "Superseded by newer job", cancelled: true });
      return;
    }

    const transfer: Transferable[] = [result.rgba.data.buffer];
    if (result.objectAlpha) transfer.push(result.objectAlpha.buffer);

    postOut(
      {
        jobId,
        rgba: result.rgba,
        bbox: result.bbox,
        timings: result.timings,
        objectAlpha: result.objectAlpha,
        hairStats: result.hairStats,
      },
      transfer
    );
  } catch (err: any) {
    postOut({
      jobId,
      error: err?.message || "Error during edge refinement",
    });
  }
}

self.addEventListener("message", (event: MessageEvent<RefineJobMessage>) => {
  const job = event.data;
  if (!job || typeof job !== "object" || !job.jobId) return;

  latestJobId = job.jobId;

  // Enqueue serially so jobs never overlap, while `latestJobId` skips/aborts
  // obsolete jobs immediately.
  activeQueue = activeQueue
    .then(() => processJob(job))
    .catch((err) => {
      console.error("[refineWorker] Unexpected error:", err);
    });
});
