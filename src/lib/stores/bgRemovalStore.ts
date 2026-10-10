/**
 * 
 * Unified reactive Preact signals store for Background Removal:
 * Supports two modes: magic wand and ai mode
 * 
 * ─────────────────────────────────────────────────────────────────
 */

import { signal, computed } from "@preact/signals";
import {
  bgRemovalService,
  pickAutoModel,
  detectDeviceHardware,
  MODEL_METADATA,
  type ModelType,
  type RemovalResult,
  type ProgressEvent,
  type DeviceHardware,
} from "../../services/bgRemovalService";
import {
  bgRemovalEngine,
  type ColorSample,
} from "../../services/bgRemovalEngine";
import { toast } from "../toastStore";

export type { ColorSample } from "../../services/bgRemovalEngine";
export type RemovalMethod = "magic-wand" | "ai";
export type ModelStatus = "unloaded" | "loading" | "ready" | "error";
export type ManualTool = "none" | "picker" | "erase" | "restore";
export type ViewMode = "cutout" | "split";

// ── General Method & Viewport State ──
export const removalMethod = signal<RemovalMethod>("magic-wand");
export const viewMode = signal<ViewMode>("cutout");

export function setViewMode(mode: ViewMode): void {
  viewMode.value = mode;
}

export function toggleViewMode(): void {
  viewMode.value = viewMode.value === "cutout" ? "split" : "cutout";
}

// ── Undo / Redo History Stack ──
interface BgRemovalSnapshot {
  engineState: {
    mask: Uint8Array;
    manualMask: Uint8Array;
    hasEdits: boolean;
    aiBaseMask: Uint8Array | null;
  };
  samples: ColorSample[];
  tolerance: number;
  feather: number;
  expand: number;
  mode: "connected" | "global";
  invert: boolean;
}

const undoStack: BgRemovalSnapshot[] = [];
const redoStack: BgRemovalSnapshot[] = [];
export const canUndo = signal<boolean>(false);
export const canRedo = signal<boolean>(false);

function updateUndoRedoSignals(): void {
  canUndo.value = undoStack.length > 0;
  canRedo.value = redoStack.length > 0;
}

export function saveHistorySnapshot(): void {
  const engineSnap = bgRemovalEngine.getSnapshot();
  if (!engineSnap) return;

  undoStack.push({
    engineState: engineSnap,
    samples: [...colorSamples.value],
    tolerance: magicTolerance.value,
    feather: magicFeather.value,
    expand: magicExpand.value,
    mode: magicMode.value,
    invert: magicInvert.value,
  });

  if (undoStack.length > 25) {
    undoStack.shift();
  }

  redoStack.length = 0;
  updateUndoRedoSignals();
}

export function undo(imageId?: string): void {
  if (undoStack.length === 0) return;

  const currentSnap = bgRemovalEngine.getSnapshot();
  if (currentSnap) {
    redoStack.push({
      engineState: currentSnap,
      samples: [...colorSamples.value],
      tolerance: magicTolerance.value,
      feather: magicFeather.value,
      expand: magicExpand.value,
      mode: magicMode.value,
      invert: magicInvert.value,
    });
  }

  const prev = undoStack.pop()!;
  bgRemovalEngine.restoreSnapshot(prev.engineState);
  colorSamples.value = prev.samples;
  magicTolerance.value = prev.tolerance;
  magicFeather.value = prev.feather;
  magicExpand.value = prev.expand;
  magicMode.value = prev.mode;
  magicInvert.value = prev.invert;

  updateUndoRedoSignals();
  if (imageId) {
    scheduleSyncResult(imageId, 100);
  }
}

export function redo(imageId?: string): void {
  if (redoStack.length === 0) return;

  const currentSnap = bgRemovalEngine.getSnapshot();
  if (currentSnap) {
    undoStack.push({
      engineState: currentSnap,
      samples: [...colorSamples.value],
      tolerance: magicTolerance.value,
      feather: magicFeather.value,
      expand: magicExpand.value,
      mode: magicMode.value,
      invert: magicInvert.value,
    });
  }

  const next = redoStack.pop()!;
  bgRemovalEngine.restoreSnapshot(next.engineState);
  colorSamples.value = next.samples;
  magicTolerance.value = next.tolerance;
  magicFeather.value = next.feather;
  magicExpand.value = next.expand;
  magicMode.value = next.mode;
  magicInvert.value = next.invert;

  updateUndoRedoSignals();
  if (imageId) {
    scheduleSyncResult(imageId, 100);
  }
}

export function clearHistory(): void {
  undoStack.length = 0;
  redoStack.length = 0;
  updateUndoRedoSignals();
}

// ── Magic Wand / Pick Color & Brush (Sin IA) State ──
export const magicTolerance = signal<number>(25);
export const magicFeather = signal<number>(2);
export const magicExpand = signal<number>(0); // 0 - 15 px
export const magicMode = signal<"connected" | "global">("connected");
export const magicInvert = signal<boolean>(false);
export const activeManualTool = signal<ManualTool>("none");
export const brushSize = signal<number>(35); // 5 - 120 px
export const colorSamples = signal<ColorSample[]>([]);

let syncResultDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let recomputeDebounceTimer: ReturnType<typeof setTimeout> | null = null;

// ── AI Model State ──
export const selectedModel = signal<ModelType>(pickAutoModel());
export const isAutoDetected = signal<boolean>(true);
export const modelStatus = signal<ModelStatus>("unloaded");
export const isProcessing = signal<boolean>(false);
export const progress = signal<ProgressEvent | null>(null);

// ── Results Map ──
export const results = signal<Record<string, RemovalResult>>({});

// ── Computed Properties ──
export const activeModelMeta = computed(() => MODEL_METADATA[selectedModel.value]);
export const hardwareInfo = computed<DeviceHardware>(() => detectDeviceHardware());
export const recommendedModel = computed<ModelType>(() => pickAutoModel());
export const hasAnyResult = computed(() => Object.keys(results.value).length > 0);
export const hasSamples = computed(() => colorSamples.value.length > 0);

// ── Actions: General ──

export function setRemovalMethod(method: RemovalMethod): void {
  removalMethod.value = method;
}

export function setManualTool(tool: ManualTool): void {
  activeManualTool.value = tool;
}

export function toggleManualTool(tool: ManualTool): void {
  if (activeManualTool.value === tool) {
    activeManualTool.value = "none";
  } else {
    activeManualTool.value = tool;
  }
}

export function setBrushSize(size: number): void {
  brushSize.value = Math.max(5, Math.min(150, size));
}

/**
 * Initializes engine for a loaded image file
 */
export async function initImageInEngine(file: File): Promise<void> {
  try {
    await bgRemovalEngine.loadImage(file);
    clearHistory();
  } catch (err) {
    console.error("[bgRemovalStore] Error initializing image in engine:", err);
  }
}

/**
 * Debounced synchronization of engine's canvas to results.value for downloading.
 * Runs in the background AFTER strokes without freezing drawing or causing rerenders during gestures.
 */
export function scheduleSyncResult(imageId: string, delayMs = 300): void {
  if (syncResultDebounceTimer) {
    clearTimeout(syncResultDebounceTimer);
  }
  syncResultDebounceTimer = setTimeout(async () => {
    syncResultDebounceTimer = null;
    try {
      const blob = await bgRemovalEngine.exportBlob();
      if (!blob) return;

      const existing = results.value[imageId];
      if (existing) {
        URL.revokeObjectURL(existing.url);
      }

      const url = URL.createObjectURL(blob);
      results.value = {
        ...results.value,
        [imageId]: { id: imageId, blob, url },
      };
    } catch (err) {
      console.error("[bgRemovalStore] Error exporting result blob:", err);
    }
  }, delayMs);
}

let recomputeRafId: number | null = null;
let pendingRecomputeImageId: string | null = null;

/**
 * Coalesced 60fps recompute on engine buffers for real-time slider updates,
 * with debounced background PNG blob export.
 */
export function scheduleMagicWandRecompute(
  imageId: string,
  syncDelayMs = 400
): void {
  pendingRecomputeImageId = imageId;

  // Always debounce the background PNG export
  scheduleSyncResult(imageId, syncDelayMs);

  // If a frame is already scheduled, let it run with the newest signal values
  if (recomputeRafId !== null) return;

  if (typeof requestAnimationFrame === "undefined") {
    bgRemovalEngine.recomputeFromSettings(colorSamples.value, {
      tolerance: magicTolerance.value,
      feather: magicFeather.value,
      expand: magicExpand.value,
      mode: magicMode.value,
      invert: magicInvert.value,
    });
    return;
  }

  recomputeRafId = requestAnimationFrame(() => {
    recomputeRafId = null;
    bgRemovalEngine.recomputeFromSettings(colorSamples.value, {
      tolerance: magicTolerance.value,
      feather: magicFeather.value,
      expand: magicExpand.value,
      mode: magicMode.value,
      invert: magicInvert.value,
    });
  });
}

/**
 * Adds a color sample point clicked on the image canvas (Gotero)
 */
export async function addColorSample(
  imageId: string,
  file: File,
  imgX: number,
  imgY: number
): Promise<void> {
  if (!bgRemovalEngine.isReady) {
    await bgRemovalEngine.loadImage(file);
  }

  const sampleColor = bgRemovalEngine.getColorAt(imgX, imgY);
  if (!sampleColor) return;

  saveHistorySnapshot();

  const sample: ColorSample = {
    x: imgX,
    y: imgY,
    r: sampleColor.r,
    g: sampleColor.g,
    b: sampleColor.b,
    a: 255,
    hex: sampleColor.hex,
  };

  colorSamples.value = [...colorSamples.value, sample];

  // Apply instant flood-fill / wand on engine
  bgRemovalEngine.applyMagicWand(
    imgX,
    imgY,
    magicTolerance.value,
    magicMode.value
  );

  // If feather or expand is configured, recompute with those options
  if (magicFeather.value > 0 || magicExpand.value > 0) {
    bgRemovalEngine.recomputeFromSettings(colorSamples.value, {
      tolerance: magicTolerance.value,
      feather: magicFeather.value,
      expand: magicExpand.value,
      mode: magicMode.value,
      invert: magicInvert.value,
    });
  }

  scheduleSyncResult(imageId, 200);
}

/**
 * Synchronous, zero-lag brush stroke (erase or restore) directly on the engine buffer
 */
export function applyBrushStroke(
  _imageId: string,
  _file: File,
  imgX: number,
  imgY: number,
  radius: number,
  action: "erase" | "restore"
): void {
  bgRemovalEngine.applyBrushStroke(imgX, imgY, radius, action);
}

/**
 * Call when a brush stroke is finished (pointerup) to queue background PNG export
 */
export function finishBrushStroke(imageId: string): void {
  scheduleSyncResult(imageId, 300);
}

/**
 * Removes a specific sampled point
 */
export async function removeColorSample(
  index: number,
  imageId: string
): Promise<void> {
  saveHistorySnapshot();
  const updated = [...colorSamples.value];
  updated.splice(index, 1);
  colorSamples.value = updated;

  if (updated.length === 0) {
    bgRemovalEngine.reset();
    clearResult(imageId);
  } else {
    scheduleMagicWandRecompute(imageId, 10);
  }
}

/**
 * Clears all sampled colors and manual brush strokes for an image
 */
export async function resetMagicWand(imageId: string): Promise<void> {
  saveHistorySnapshot();
  colorSamples.value = [];
  bgRemovalEngine.reset();
  clearResult(imageId);
}

export function setMagicTolerance(val: number, imageId?: string): void {
  magicTolerance.value = Math.max(0, Math.min(100, val));
  if (imageId && colorSamples.value.length > 0) {
    scheduleMagicWandRecompute(imageId, 400);
  }
}

export function setMagicFeather(val: number, imageId?: string): void {
  magicFeather.value = Math.max(0, Math.min(20, val));
  if (imageId && (colorSamples.value.length > 0 || bgRemovalEngine.hasEdits)) {
    scheduleMagicWandRecompute(imageId, 400);
  }
}

export function setMagicExpand(val: number, imageId?: string): void {
  magicExpand.value = Math.max(0, Math.min(15, val));
  if (imageId && (colorSamples.value.length > 0 || bgRemovalEngine.hasEdits)) {
    scheduleMagicWandRecompute(imageId, 400);
  }
}

export function setMagicMode(
  mode: "connected" | "global",
  imageId?: string
): void {
  magicMode.value = mode;
  if (imageId && colorSamples.value.length > 0) {
    scheduleMagicWandRecompute(imageId, 400);
  }
}

export function toggleMagicInvert(imageId?: string): void {
  saveHistorySnapshot();
  magicInvert.value = !magicInvert.value;
  if (imageId && (colorSamples.value.length > 0 || bgRemovalEngine.hasEdits)) {
    scheduleMagicWandRecompute(imageId, 400);
  }
}

// ── Actions: AI Model (Con IA) ──

export function setModel(model: ModelType, isManual = true): void {
  selectedModel.value = model;
  if (isManual) isAutoDetected.value = false;
  bgRemovalService.setModel(model);
  modelStatus.value = bgRemovalService.isModelReady(model) ? "ready" : "unloaded";
}

export async function activateModel(modelOverride?: ModelType): Promise<boolean> {
  const targetModel = modelOverride || selectedModel.value;
  if (modelStatus.value === "loading") return false;

  modelStatus.value = "loading";
  progress.value = null;

  const unsub = bgRemovalService.onProgress((p) => {
    progress.value = p;
  });

  try {
    await bgRemovalService.preload(targetModel);
    modelStatus.value = "ready";
    toast.success(`Motor ${MODEL_METADATA[targetModel].name} listo en memoria.`);
    return true;
  } catch (err: any) {
    console.error("[bgRemovalStore] Activation error:", err);
    modelStatus.value = "error";
    toast.error(`Error al descargar modelo: ${err?.message || "Fallo de red"}`);
    return false;
  } finally {
    unsub();
    progress.value = null;
  }
}

export async function processImageWithAI(
  imageId: string,
  file: File
): Promise<RemovalResult | null> {
  if (isProcessing.value) return null;

  const currentModel = selectedModel.value;

  if (modelStatus.value !== "ready") {
    const ok = await activateModel(currentModel);
    if (!ok) return null;
  }

  isProcessing.value = true;
  progress.value = null;

  const unsub = bgRemovalService.onProgress((p) => {
    progress.value = p;
  });

  try {
    const result = await bgRemovalService.remove(file, currentModel);
    results.value = { ...results.value, [imageId]: result };

    // Save snapshot of state prior to AI cutout so it can be undone
    saveHistorySnapshot();

    // Also load cutout into the 0-lag engine so user can fine-tune with manual brushes!
    await bgRemovalEngine.loadFromCutout(result.blob);

    toast.success("¡Fondo removido con éxito con IA!");
    return result;
  } catch (err: any) {
    console.error("[bgRemovalStore] Inference error:", err);
    toast.error(`Error al procesar: ${err?.message || "Inferencia fallida"}`);
    return null;
  } finally {
    unsub();
    isProcessing.value = false;
    progress.value = null;
  }
}

export function clearResult(imageId: string): void {
  const existing = results.value[imageId];
  if (existing) {
    URL.revokeObjectURL(existing.url);
    const { [imageId]: _, ...rest } = results.value;
    results.value = rest;
  }
}
