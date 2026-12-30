/**
 * 
 * Unified reactive Preact signals store for Background Removal:
 * Three non-destructive tools over the same image and alpha mask:
 * magic wand / color picker, automatic AI models and SlimSAM point prompts.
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
  type ModelCacheState,
  type BiRefNetUnsupportedReason,
  type RemovalResult,
  type ProgressEvent,
  type DeviceHardware,
} from "../../services/bgRemovalService";
import {
  bgRemovalEngine,
  type BgRemovalSnapshot,
  type ColorSample,
  type SamMaskOp,
} from "../../services/bgRemovalEngine";
import {
  slimSamService,
  type SlimSamCacheState,
} from "../../services/slimsamService";
import {
  refineService,
  RefineCancelledError,
  type HairStats,
  type RefineParamsOverride,
} from "../../services/refineService";
import { toast } from "../toastStore";

export type { ColorSample } from "../../services/bgRemovalEngine";
export type RemovalMethod = "magic-wand" | "ai" | "sam";
export type ModelStatus = "unloaded" | "loading" | "ready" | "error";
export type ManualTool = "none" | "picker" | "erase" | "restore";
export type SamAction = "add" | "subtract";
export type SamModelStatus = "unloaded" | "loading" | "ready" | "error";
export type SamEmbeddingStatus = "idle" | "encoding" | "ready" | "error";
export type ViewMode = "cutout" | "split";

export interface SamPoint {
  id: string;
  x: number;
  y: number;
  action: SamAction;
}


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
interface BgRemovalHistoryEntry {
  engineState: BgRemovalSnapshot;
  samples: ColorSample[];
  samPoints: SamPoint[];
  tolerance: number;
  feather: number;
  expand: number;
  mode: "connected" | "global";
  invert: boolean;
}

const undoStack: BgRemovalHistoryEntry[] = [];
const redoStack: BgRemovalHistoryEntry[] = [];
export const canUndo = signal<boolean>(false);
export const canRedo = signal<boolean>(false);

function updateUndoRedoSignals(): void {
  canUndo.value = undoStack.length > 0;
  canRedo.value = redoStack.length > 0;
}

function captureHistoryEntry(engineState: BgRemovalSnapshot): BgRemovalHistoryEntry {
  return {
    engineState,
    samples: [...colorSamples.value],
    samPoints: [...samPoints.value],
    tolerance: magicTolerance.value,
    feather: magicFeather.value,
    expand: magicExpand.value,
    mode: magicMode.value,
    invert: magicInvert.value,
  };
}

function applyHistoryEntry(entry: BgRemovalHistoryEntry): void {
  bgRemovalEngine.restoreSnapshot(entry.engineState);
  aiBaseActive.value = Boolean(entry.engineState.aiBaseMask);
  colorSamples.value = entry.samples;
  samPoints.value = entry.samPoints;
  magicTolerance.value = entry.tolerance;
  magicFeather.value = entry.feather;
  magicExpand.value = entry.expand;
  magicMode.value = entry.mode;
  magicInvert.value = entry.invert;
}

export function saveHistorySnapshot(): void {
  const engineSnap = bgRemovalEngine.getSnapshot();
  if (!engineSnap) return;

  undoStack.push(captureHistoryEntry(engineSnap));

  // Each snapshot holds full-res mask copies, so cap by megapixels to bound
  // RAM on large images (a 4K snapshot is ~25 MB across its three arrays).
  const pixels = bgRemovalEngine.width * bgRemovalEngine.height;
  const cap = pixels > 6_000_000 ? 8 : pixels > 2_500_000 ? 12 : 25;

  while (undoStack.length > cap) {
    undoStack.shift();
  }

  redoStack.length = 0;
  updateUndoRedoSignals();
}

export function undo(imageId?: string): void {
  if (undoStack.length === 0) return;

  const currentSnap = bgRemovalEngine.getSnapshot();
  if (currentSnap) {
    redoStack.push(captureHistoryEntry(currentSnap));
  }

  applyHistoryEntry(undoStack.pop()!);

  updateUndoRedoSignals();
  if (imageId) {
    scheduleSyncResult(imageId, 100);
  }
}

export function redo(imageId?: string): void {
  if (redoStack.length === 0) return;

  const currentSnap = bgRemovalEngine.getSnapshot();
  if (currentSnap) {
    undoStack.push(captureHistoryEntry(currentSnap));
  }

  applyHistoryEntry(redoStack.pop()!);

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

// ── AI Model State ──
export type ModelCacheStatus = ModelCacheState;
export type BirefNetSupport = "unknown" | "checking" | "supported" | "unsupported";

export const selectedModel = signal<ModelType>(pickAutoModel());
export const isAutoDetected = signal<boolean>(true);
export const modelStatus = signal<ModelStatus>("unloaded");
export const modelCacheState = signal<ModelCacheState>("unknown");
export const birefnetSupport = signal<BirefNetSupport>("unknown");
export const birefnetUnsupportedReason =
  signal<BiRefNetUnsupportedReason | null>(null);
export const birefnetSupportDetail = signal<string>("");
export const isProcessing = signal<boolean>(false);
export const progress = signal<ProgressEvent | null>(null);

// ── SlimSAM Point Selector State ──
export const samAction = signal<SamAction>("add");
export const samPoints = signal<SamPoint[]>([]);
export const samStatus = signal<SamModelStatus>("unloaded");
export const samCacheState = signal<SlimSamCacheState>("unknown");
export const samProgress = signal<ProgressEvent | null>(null);
export const samEmbeddingStatus = signal<SamEmbeddingStatus>("idle");
export const samEncodingPercent = signal<number | null>(null);
export const isSamProcessing = signal<boolean>(false);
/** Optional on-demand hair/fur matting on SAM edge bands (off by default). */
export const samHairMatting = signal<boolean>(false);
/** True only while the hair-mating pass is actually running in the worker. */
export const isHairRefining = signal<boolean>(false);

export type HairRunStats = HairStats & { durationMs: number };
/** Effectiveness of the last hair pass, shown in the SAM panel. */
export const hairRefineStats = signal<HairRunStats | null>(null);

/** Keeps the hair spinner visible long enough to be perceived. */
const HAIR_LOADER_MIN_MS = 350;
let hairLoaderRun = 0;

export function setSamHairMatting(enabled: boolean): void {
  samHairMatting.value = enabled;
  if (!enabled) {
    hairLoaderRun++;
    isHairRefining.value = false;
    hairRefineStats.value = null;
  }
}

/** Live object mask under the cursor (small preview resolution). */
export interface SamHoverMask {
  mask: Uint8Array;
  width: number;
  height: number;
  score: number;
}
export const samHover = signal<SamHoverMask | null>(null);

// ── Results Map ──
export const results = signal<Record<string, RemovalResult>>({});

/** True while an AI alpha mask is installed as the shared base layer. */
export const aiBaseActive = signal<boolean>(false);

/** Id of the image currently loaded in the engine (null while loading). */
export const engineImageId = signal<string | null>(null);

// ── Computed Properties ──
export const activeModelMeta = computed(() => MODEL_METADATA[selectedModel.value]);
export const hardwareInfo = computed<DeviceHardware>(() => detectDeviceHardware());
export const recommendedModel = computed<ModelType>(() => pickAutoModel());
export const hasAnyResult = computed(() => Object.keys(results.value).length > 0);
export const hasSamples = computed(() => colorSamples.value.length > 0);

// ── Actions: General ──

export function setRemovalMethod(method: RemovalMethod): void {
  removalMethod.value = method;

  // The AI and object sections only expose the hand, so drop any brush/picker
  // left over from the color section. This also keeps the hand icon state
  // identical across the three sections.
  if (method !== "magic-wand") {
    activeManualTool.value = "none";
  }

  if (method === "sam") {
    if (slimSamService.isLoaded()) {
      samStatus.value = "ready";
    } else if (
      !slimSamService.isLoading() &&
      samStatus.value === "ready"
    ) {
      samStatus.value = "unloaded";
    }
    void refreshSamCacheState();
  } else {
    clearSamHover();
  }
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
export async function initImageInEngine(
  file: File,
  imageId?: string
): Promise<void> {
  engineImageId.value = null;
  try {
    await bgRemovalEngine.loadImage(file);
    engineImageId.value = imageId ?? null;
    clearHistory();
    resetSamSession();
  } catch (err) {
    console.error("[bgRemovalStore] Error initializing image in engine:", err);
  }
}

/**
 * Recomputes the shared mask from the current wand settings + SAM patches.
 * Used after point prompts so every tool stays in sync instantly.
 */
function recomputeSharedMask(): void {
  bgRemovalEngine.recomputeFromSettings(colorSamples.value, {
    tolerance: magicTolerance.value,
    feather: magicFeather.value,
    expand: magicExpand.value,
    mode: magicMode.value,
    invert: magicInvert.value,
  });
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
      if (existing?.url) {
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

/**
 * Coalesced 60fps recompute on engine buffers for real-time slider updates,
 * with debounced background PNG blob export.
 */
export function scheduleMagicWandRecompute(
  imageId: string,
  syncDelayMs = 400
): void {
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
    engineImageId.value = imageId;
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

  // Recompute the shared mask so SlimSAM patches stay applied on top of the
  // color selection instead of being overwritten by the direct flood fill.
  recomputeSharedMask();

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

  // Recompute from the shared base (AI + SlimSAM): removing the last color
  // sample only removes color edits, it never wipes the other tools.
  scheduleMagicWandRecompute(imageId, 10);
}

/**
 * Clears all sampled colors, manual brush strokes, AI base and SlimSAM points
 */
export async function resetMagicWand(imageId: string): Promise<void> {
  saveHistorySnapshot();
  colorSamples.value = [];
  samPoints.value = [];
  clearSamHover();
  bgRemovalEngine.reset();
  aiBaseActive.value = false;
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

let cacheCheckSequence = 0;
let supportPromise: Promise<boolean> | null = null;
let activationPromise: Promise<boolean> | null = null;
let activationModel: ModelType | null = null;

export function setModel(model: ModelType, isManual = true): void {
  const previous = selectedModel.value;
  selectedModel.value = model;
  if (isManual) isAutoDetected.value = false;
  bgRemovalService.setModel(model);
  modelStatus.value = bgRemovalService.isModelReady(model) ? "ready" : "unloaded";

  if (model === "birefnet_lite") {
    void refreshModelCacheState(model);
    void refreshBirefNetSupport();
  } else if (previous === "birefnet_lite") {
    modelCacheState.value = "unknown";
    void bgRemovalService.release("birefnet_lite");
  }
}

/**
 * Reads the real browser Cache API (no download) to decide whether the
 * BiRefNet weights are already available locally.
 */
export async function refreshModelCacheState(
  model: ModelType = selectedModel.value
): Promise<void> {
  if (model !== "birefnet_lite") {
    modelCacheState.value = "unknown";
    return;
  }

  const sequence = ++cacheCheckSequence;
  modelCacheState.value = "checking";

  try {
    const state = await bgRemovalService.checkCache(model);
    if (sequence === cacheCheckSequence) {
      modelCacheState.value = state;
    }
  } catch (err) {
    console.warn("[bgRemovalStore] Cache check error:", err);
    if (sequence === cacheCheckSequence) modelCacheState.value = "unavailable";
  }
}

/**
 * Checks WebGPU + shader-f16 support without downloading anything.
 */
export function refreshBirefNetSupport(): Promise<boolean> {
  if (supportPromise) return supportPromise;

  birefnetSupport.value = "checking";
  supportPromise = bgRemovalService
    .checkCapabilities()
    .then((caps) => {
      const supported = caps.webgpu && caps.shaderF16;
      birefnetSupport.value = supported ? "supported" : "unsupported";
      birefnetUnsupportedReason.value = supported ? null : (caps.reason ?? "error");

      if (supported) {
        birefnetSupportDetail.value = caps.adapterDescription
          ? `GPU: ${caps.adapterDescription}`
          : "";
      } else {
        const gpu = caps.adapterDescription ? ` (${caps.adapterDescription})` : "";
        birefnetSupportDetail.value =
          caps.reason === "no-gpu-api"
            ? "Este navegador no expone WebGPU (navigator.gpu no disponible: requiere un navegador compatible y contexto seguro, HTTPS o localhost)."
            : caps.reason === "no-adapter"
              ? "El navegador no devolvió ningún adaptador WebGPU (revisa la aceleración por hardware del navegador)."
              : caps.reason === "no-shader-f16"
                ? `WebGPU detectado${gpu}, pero sin shader-f16: el modelo fp16 no puede ejecutarse ahí.`
                : "No se pudo comprobar la compatibilidad WebGPU de este dispositivo.";
      }
      return supported;
    })
    .catch((err) => {
      console.warn("[bgRemovalStore] WebGPU check error:", err);
      birefnetSupport.value = "unsupported";
      birefnetUnsupportedReason.value = "error";
      birefnetSupportDetail.value =
        "No se pudo comprobar la compatibilidad WebGPU de este dispositivo.";
      return false;
    })
    .finally(() => {
      supportPromise = null;
    });

  return supportPromise;
}

export function activateModel(modelOverride?: ModelType): Promise<boolean> {
  const target = modelOverride ?? selectedModel.value;

  if (activationPromise) {
    if (activationModel === target) return activationPromise;
    // Never start a second download while another model is loading.
    return activationPromise.then(() => false);
  }

  activationModel = target;
  activationPromise = activateModelInternal(target).finally(() => {
    activationPromise = null;
    activationModel = null;
  });

  return activationPromise;
}

async function activateModelInternal(target: ModelType): Promise<boolean> {
  let model = target;

  if (model === "birefnet_lite") {
    const supported = await refreshBirefNetSupport();
    if (!supported) {
      const detail = birefnetSupportDetail.value;
      toast.warning(
        detail
          ? `${detail} Se usará ISNet FP16 (~80 MB)...`
          : "BiRefNet lite requiere WebGPU con shader-f16. Usando ISNet FP16 (~80 MB)..."
      );
      model = "isnet_fp16";
      setModel(model, true);
    }
  }

  modelStatus.value = "loading";
  progress.value = null;

  const unsub = bgRemovalService.onProgress((p) => {
    progress.value = p;
  });

  try {
    const result = await bgRemovalService.preload(model);
    modelStatus.value = "ready";

    if (model === "birefnet_lite") {
      modelCacheState.value = result.cached ? "cached" : "not-cached";
      // Re-verify from the Cache API before keeping the "cached" badge.
      void refreshModelCacheState(model);
      toast.success(
        result.cached
          ? "BiRefNet lite cargado desde la caché del navegador."
          : "BiRefNet lite descargado y listo en memoria."
      );
    } else {
      toast.success(`Motor ${MODEL_METADATA[model].name} listo en memoria.`);
    }

    return true;
  } catch (err: any) {
    console.error("[bgRemovalStore] Activation error:", err);

    if (target === "birefnet_lite" && model === "birefnet_lite") {
      toast.warning(
        `No se pudo cargar BiRefNet lite (${err?.message || "error de carga"}). Reintentando con ISNet FP16...`
      );
      setModel("isnet_fp16", true);
      modelStatus.value = "loading";

      try {
        await bgRemovalService.preload("isnet_fp16");
        modelStatus.value = "ready";
        toast.success("Motor Equilibrado (ISNet FP16) listo en memoria.");
        return true;
      } catch (fallbackErr: any) {
        console.error("[bgRemovalStore] Fallback activation error:", fallbackErr);
        modelStatus.value = "error";
        toast.error(
          `Error al descargar modelo: ${fallbackErr?.message || "Fallo de red"}`
        );
        return false;
      }
    }

    modelStatus.value = "error";
    toast.error(`Error al descargar modelo: ${err?.message || "Fallo de red"}`);
    return false;
  } finally {
    unsub();
    progress.value = null;
  }
}

async function commitAIResult(
  imageId: string,
  result: RemovalResult
): Promise<boolean> {
  const baseImageData = bgRemovalEngine.getBaseImageData();
  const canRefine =
    Boolean(result.mask && result.width && result.height && baseImageData);

  // Run the imgly (precomputed alpha) pipeline off the main thread before
  // installing the AI cutout. This is what turns a 1024-level soft mask into a
  // crisp, color-decontaminated silhouette.
  if (canRefine) {
    try {
      const refined = await refineService.refineImgly({
        imageData: baseImageData as ImageData,
        mask: result.mask as Uint8Array,
        maskWidth: result.width,
        maskHeight: result.height,
        params: {
          hair: { enabled: samHairMatting.value },
        },
      });

      if (
        refined.rgba.width !== bgRemovalEngine.width ||
        refined.rgba.height !== bgRemovalEngine.height
      ) {
        throw new Error("El tamaño del refinado no coincide con la imagen.");
      }

      saveHistorySnapshot();
      if (bgRemovalEngine.loadFromRefinedAIResult(refined.rgba)) {
        aiBaseActive.value = true;
        clearSamHover();
        recomputeSharedMask();
        scheduleSyncResult(imageId, 200);
        console.debug("[bgRemovalStore] AI refine timings (ms):", refined.timings);
        return true;
      }
    } catch (err) {
      if (err instanceof RefineCancelledError) {
        console.debug("[bgRemovalStore] AI refinement superseded.");
        return false;
      }
      console.warn(
        "[bgRemovalStore] AI refinement failed, installing raw alpha:",
        err
      );
    }
  }

  // Fallback: install the raw AI alpha if refinement was unavailable or failed.
  saveHistorySnapshot();

  // Install the AI alpha as the shared base layer only. Wand samples, brush
  // strokes and SlimSAM points/patches are preserved and re-applied on top,
  // so the result is immediately refinable in any tab.
  const installed =
    Boolean(result.mask && result.width && result.height) &&
    bgRemovalEngine.loadFromAlphaMask(result.mask!, result.width!, result.height!);

  if (!installed) {
    toast.error("El resultado de IA no coincide con el tamaño de la imagen.");
    return false;
  }

  aiBaseActive.value = true;
  clearSamHover();

  // Recompose the shared mask (AI base + wand + SAM + brush) and refresh the
  // cached export blob from the engine, the single source of truth.
  recomputeSharedMask();
  scheduleSyncResult(imageId, 200);
  return true;
}

export async function processImageWithAI(
  imageId: string,
  file: File
): Promise<RemovalResult | null> {
  if (isProcessing.value) return null;

  if (
    modelStatus.value !== "ready" ||
    !bgRemovalService.isModelReady(selectedModel.value)
  ) {
    const ok = await activateModel();
    if (!ok) return null;
  }

  const currentModel = selectedModel.value;

  isProcessing.value = true;
  progress.value = null;

  const unsub = bgRemovalService.onProgress((p) => {
    progress.value = p;
  });

  try {
    const result = await bgRemovalService.remove(file, currentModel);
    const installed = await commitAIResult(imageId, result);
    if (installed) {
      toast.success("¡Fondo removido con éxito con IA!");
      return result;
    }
    return null;
  } catch (err: any) {
    console.error("[bgRemovalStore] Inference error:", err);

    if (currentModel === "birefnet_lite") {
      toast.warning(
        "BiRefNet lite falló durante la inferencia. Reintentando con ISNet FP16..."
      );
      await bgRemovalService.release("birefnet_lite").catch(() => undefined);
      setModel("isnet_fp16", true);

      const ok = await activateModel("isnet_fp16");
      if (ok) {
        try {
          const fallbackResult = await bgRemovalService.remove(
            file,
            "isnet_fp16"
          );
          const installed = await commitAIResult(imageId, fallbackResult);
          if (!installed) return null;
          toast.success("¡Fondo removido con ISNet FP16!");
          return fallbackResult;
        } catch (fallbackErr: any) {
          console.error(
            "[bgRemovalStore] Fallback inference error:",
            fallbackErr
          );
          toast.error(
            `Error al procesar: ${fallbackErr?.message || "Inferencia fallida"}`
          );
          return null;
        }
      }

      return null;
    }

    toast.error(`Error al procesar: ${err?.message || "Inferencia fallida"}`);
    return null;
  } finally {
    unsub();
    isProcessing.value = false;
    progress.value = null;
  }
}

// ── Actions: SlimSAM point selector ──

let samActivationPromise: Promise<boolean> | null = null;
let samEmbeddingPromise: Promise<boolean> | null = null;
let samEmbeddingImageId: string | null = null;
let samEmbeddingSequence = 0;
let samCacheSequence = 0;
let samPointSequence = 0;

// Live hover preview state (latest-point coalescing).
let samImageSize: { width: number; height: number } | null = null;
let samHoverPoint: { imageId: string; file: File; x: number; y: number } | null = null;
let samHoverLast: { x: number; y: number } | null = null;
let samHoverTimer: ReturnType<typeof setTimeout> | null = null;
let samHoverBusy = false;
let samHoverGeneration = 0;

// Forward the worker's encoder/decoder progress into the SAM panel.
slimSamService.onProgress((p) => {
  if (p.phase === "encode" || p.phase === "decode") {
    samEncodingPercent.value = p.percent;
    return;
  }

  samProgress.value = {
    key: `slimsam:${p.phase}`,
    current: p.loaded,
    total: p.total,
    percent: p.percent,
    stage: p.phase === "download" ? "download" : "init",
    message: p.message,
  };
});

export function setSamAction(action: SamAction): void {
  samAction.value = action;
}

export function toggleSamAction(): void {
  samAction.value = samAction.value === "add" ? "subtract" : "add";
}

export function resetSamSession(): void {
  samPoints.value = [];
  samEmbeddingStatus.value = "idle";
  samEmbeddingImageId = null;
  samEmbeddingPromise = null;
  samEmbeddingSequence += 1;
  samEncodingPercent.value = null;
  isSamProcessing.value = false;
  samImageSize = null;
  aiBaseActive.value = false;
  clearSamHover();
}

/**
 * Reads the shared `transformers-cache` without downloading anything.
 */
export async function refreshSamCacheState(): Promise<void> {
  if (typeof caches === "undefined") {
    samCacheState.value = "unavailable";
    return;
  }

  const sequence = ++samCacheSequence;
  samCacheState.value = "checking";

  try {
    const state = await slimSamService.inspectCache();
    if (sequence === samCacheSequence) {
      samCacheState.value = state;
    }
  } catch (err) {
    console.warn("[bgRemovalStore] SlimSAM cache check error:", err);
    if (sequence === samCacheSequence) samCacheState.value = "unavailable";
  }
}

/**
 * Downloads/loads SlimSAM-77 on demand. Never called on page load.
 */
export function activateSam(): Promise<boolean> {
  if (samActivationPromise) return samActivationPromise;
  if (samStatus.value === "ready" && slimSamService.isLoaded()) {
    return Promise.resolve(true);
  }

  samStatus.value = "loading";
  samProgress.value = null;

  samActivationPromise = (async (): Promise<boolean> => {
    try {
      const result = await slimSamService.load();
      samStatus.value = "ready";
      samCacheState.value = result.cached ? "cached" : "not-cached";
      void refreshSamCacheState();
      toast.success(
        result.cached
          ? "SlimSAM-77 cargado desde la caché del navegador."
          : "SlimSAM-77 descargado y listo en memoria."
      );
      return true;
    } catch (err: any) {
      console.error("[bgRemovalStore] SlimSAM activation error:", err);
      samStatus.value = "error";
      toast.error(
        `No se pudo cargar SlimSAM-77: ${err?.message || "Fallo de red"}`
      );
      return false;
    } finally {
      samProgress.value = null;
      samActivationPromise = null;
    }
  })();

  return samActivationPromise;
}

/**
 * Runs the vision encoder once per image (idempotent, deduplicated).
 */
export function ensureSamEmbedding(imageId: string, file: File): Promise<boolean> {
  if (samStatus.value !== "ready") return Promise.resolve(false);

  if (
    samEmbeddingImageId === imageId &&
    samEmbeddingStatus.value === "ready"
  ) {
    return Promise.resolve(true);
  }
  if (samEmbeddingImageId === imageId && samEmbeddingPromise) {
    return samEmbeddingPromise;
  }

  const sequence = ++samEmbeddingSequence;
  samEmbeddingImageId = imageId;
  samEmbeddingStatus.value = "encoding";
  samEncodingPercent.value = null;

  samEmbeddingPromise = slimSamService
    .embed(imageId, file)
    .then((result) => {
      if (sequence !== samEmbeddingSequence) return false;
      samEmbeddingStatus.value = "ready";
      samEncodingPercent.value = null;
      samImageSize = { width: result.width, height: result.height };
      return true;
    })
    .catch((err) => {
      if (sequence !== samEmbeddingSequence) return false;
      console.error("[bgRemovalStore] SlimSAM embedding error:", err);
      samEmbeddingStatus.value = "error";
      samEncodingPercent.value = null;
      toast.error(
        "No se pudo preparar la imagen para el selector de objetos."
      );
      return false;
    })
    .finally(() => {
      if (sequence === samEmbeddingSequence) samEmbeddingPromise = null;
    });

  return samEmbeddingPromise;
}

/**
 * Stops the live hover preview and invalidates any in-flight request.
 */
export function clearSamHover(): void {
  samHoverGeneration += 1;
  samHoverPoint = null;
  samHoverLast = null;
  if (samHoverTimer) {
    clearTimeout(samHoverTimer);
    samHoverTimer = null;
  }
  samHover.value = null;
}

/**
 * Requests a live mask preview for the object under the cursor.
 * Coalesces moves and runs at most one decoder at a time.
 */
export function requestSamHover(
  imageId: string,
  file: File,
  imgX: number,
  imgY: number
): void {
  if (removalMethod.value !== "sam") return;
  if (samStatus.value !== "ready") return;
  if (isSamProcessing.value) return;
  if (samEmbeddingStatus.value === "error") return;

  // Avoid re-decoding when the cursor barely moved (scaled to image size).
  const threshold = samImageSize
    ? Math.max(4, Math.max(samImageSize.width, samImageSize.height) * 0.003)
    : 8;

  if (samHoverLast) {
    const dx = imgX - samHoverLast.x;
    const dy = imgY - samHoverLast.y;
    if (dx * dx + dy * dy < threshold * threshold) return;
  }

  samHoverLast = { x: imgX, y: imgY };
  samHoverPoint = { imageId, file, x: imgX, y: imgY };

  // Decode immediately as long as the previous one finished; otherwise the
  // running decode will pick up this newest point when it completes.
  if (samHoverBusy || samHoverTimer) return;
  scheduleSamHover(0);
}

function scheduleSamHover(delay: number): void {
  if (samHoverTimer) clearTimeout(samHoverTimer);
  samHoverTimer = setTimeout(() => {
    samHoverTimer = null;
    void runSamHover();
  }, delay);
}

async function runSamHover(): Promise<void> {
  if (removalMethod.value !== "sam") return;
  if (samHoverBusy) return;

  const point = samHoverPoint;
  samHoverPoint = null;
  if (!point) return;

  const generation = samHoverGeneration;
  samHoverBusy = true;

  try {
    if (isSamProcessing.value) return;

    const ready = await ensureSamEmbedding(point.imageId, point.file);
    if (!ready || generation !== samHoverGeneration) return;
    if (removalMethod.value !== "sam") return;
    if (samEmbeddingImageId !== point.imageId) return;

    // A newer cursor position is already waiting: skip this stale decode.
    if (samHoverPoint) return;

    const result = await slimSamService.segment(
      point.imageId,
      point.x,
      point.y,
      { preview: true }
    );

    if (generation !== samHoverGeneration) return;
    if (removalMethod.value !== "sam") return;
    if (!result.mask) return;

    samHover.value = {
      mask: result.mask,
      width: result.width,
      height: result.height,
      score: result.score,
    };
  } catch (err: any) {
    if (generation !== samHoverGeneration) return;

    if (err?.code === "encode") {
      samEmbeddingStatus.value = "idle";
      samEmbeddingImageId = null;
    }
    // Hover failures stay silent; the panel still reports real errors.
    console.warn("[bgRemovalStore] SlimSAM hover error:", err);
  } finally {
    samHoverBusy = false;
    if (samHoverPoint && !samHoverTimer) scheduleSamHover(0);
  }
}

/** Tuned defaults for the SAM pass (one refinement over the combined alpha). */
const SAM_REFINE_PARAMS: RefineParamsOverride = {
  band: { lo: 0.02, hi: 0.98, dilate: 4 },
  guided: { radius: 8, eps: 2e-3, subsample: 4 },
  tighten: { lo: 0.2, hi: 0.92 },
  shrink: 0,
  fusion: { rLarge: 45, rSmall: 3 },
};

/**
 * Combined-mask pass after a removal: only smooths the seam, so it skips the
 * second tighten (the alpha was already tightened) and hair matting.
 */
const COMBINED_SAM_REFINE_PARAMS: RefineParamsOverride = {
  band: { lo: 0.02, hi: 0.98, dilate: 4 },
  guided: { radius: 6, eps: 2e-3, subsample: 4 },
  tighten: null,
  shrink: 0,
  fusion: { rLarge: 45, rSmall: 3 },
  hair: {
    enabled: false,
    dilate: 10,
    opts: {},
    guided: { radius: 4, eps: 1e-3, subsample: 2 },
  },
};

/**
 * Re-refines the accumulated SAM alpha once around a modified region.
 *
 * When `modifiedBBox` is provided, the worker only refines that region and
 * preserves the rest of the accumulated alpha. `preserveAlpha` (optional)
 * supplies the previously refined alpha for the untouched area, so removing a
 * point does not discard the refinement of the remaining objects.
 */
async function refineCombinedSamMask(
  imageId: string,
  modifiedBBox?: { x: number; y: number; width: number; height: number },
  preserveAlpha?: Float32Array
): Promise<void> {
  if (bgRemovalEngine.getSamOperationCount() === 0) {
    bgRemovalEngine.clearSamRefinement();
    recomputeSharedMask();
    scheduleSyncResult(imageId, 150);
    return;
  }

  // With active color samples the wand recomputes the master mask on every
  // slider change, so an installed combined alpha would be overwritten anyway.
  if (colorSamples.value.length > 0) {
    scheduleSyncResult(imageId, 150);
    return;
  }

  const baseImageData = bgRemovalEngine.getBaseImageData();
  const alpha = bgRemovalEngine.getAlphaFloat32();
  if (!baseImageData || !alpha) return;

  const { width, height } = baseImageData;
  const mask = new Uint8Array(alpha.length);
  const bbox = modifiedBBox;
  const hasBox = Boolean(bbox && bbox.width > 0 && bbox.height > 0);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    const outsideY = hasBox && (y < bbox!.y || y >= bbox!.y + bbox!.height);
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      const outside =
        outsideY || (hasBox && (x < bbox!.x || x >= bbox!.x + bbox!.width));
      const a =
        preserveAlpha && outside ? preserveAlpha[idx] : alpha[idx];
      mask[idx] = a <= 0 ? 0 : a >= 1 ? 255 : (a * 255 + 0.5) | 0;
    }
  }

  try {
    const refined = await refineService.refineImgly({
      imageData: baseImageData,
      mask,
      maskWidth: baseImageData.width,
      maskHeight: baseImageData.height,
      params: {
        ...COMBINED_SAM_REFINE_PARAMS,
        ...(hasBox ? { bboxOverride: bbox } : {}),
      },
    });

    if (bgRemovalEngine.installSamCombinedAlpha(refined.rgba)) {
      recomputeSharedMask();
      scheduleSyncResult(imageId, 150);
      console.debug(
        "[bgRemovalStore] Combined SAM refine timings (ms):",
        refined.timings
      );
    }
  } catch (err) {
    if (err instanceof RefineCancelledError) {
      console.debug("[bgRemovalStore] Combined SAM refinement superseded.");
      return;
    }
    console.warn("[bgRemovalStore] Combined SAM refinement failed:", err);
  }
}

/**
 * Applies a single canvas click as a `+ Conservar` or `- Quitar` SAM patch.
 *
 * Flow: SlimSAM logits → `refine.worker.ts` samples the object alpha, combines
 * it with the current accumulated alpha (`max` / `min`) and refines the result
 * once (band → guided filter → tighten → Blur-Fusion → optional hair).
 */
export async function applySamPoint(
  imageId: string,
  file: File,
  imgX: number,
  imgY: number
): Promise<void> {
  if (isSamProcessing.value) return;

  if (samStatus.value === "unloaded" || samStatus.value === "error") {
    toast.info(
      "Descarga el modelo SlimSAM-77 en el panel para usar el selector de objetos."
    );
    return;
  }
  if (samStatus.value === "loading") return;

  clearSamHover();

  // Capture the action at click time so changing the pill mid-inference does
  // not silently change what this click does.
  const op: SamMaskOp = samAction.value;

  const ready = await ensureSamEmbedding(imageId, file);
  if (!ready || samEmbeddingImageId !== imageId) return;
  if (isSamProcessing.value) return;

  isSamProcessing.value = true;

  // Capture hair intent at click time; the loader stays visible a minimum
  // amount of time so the pass is perceivable.
  const useHair = samHairMatting.value;
  const hairRun = useHair ? ++hairLoaderRun : 0;
  if (useHair) isHairRefining.value = true;

  try {
    const result = await slimSamService.segment(imageId, imgX, imgY);
    if (samEmbeddingImageId !== imageId) return;

    if (!result.logits) {
      toast.error("SlimSAM no devolvió logits para refinar. Intenta de nuevo.");
      return;
    }

    const baseImageData = bgRemovalEngine.getBaseImageData();
    const baseAlpha = bgRemovalEngine.getSamBaseAlpha(op);
    if (!baseImageData || !baseAlpha) {
      toast.error("La imagen todavía no está lista en el lienzo.");
      return;
    }

    // One refinement over the combined alpha: the new object is merged into
    // the base with max/min BEFORE the band, guided filter and Blur-Fusion.
    const refined = await refineService.refineSam({
      imageData: baseImageData,
      logits: result.logits,
      reshapedSize: result.reshapedSize,
      logitWidth: result.logitWidth,
      logitHeight: result.logitHeight,
      padSize: result.padSize,
      params: {
        ...SAM_REFINE_PARAMS,
        combineOp: op,
        baseAlpha,
        hair: { enabled: useHair },
      },
      cancelOlder: true,
    });

    if (samEmbeddingImageId !== imageId) return;

    if (
      refined.bbox.width === 0 ||
      refined.bbox.height === 0 ||
      !refined.objectAlpha
    ) {
      toast.info("No se detectó ningún objeto en ese punto. Prueba otro lugar.");
      return;
    }

    if (useHair) {
      hairRefineStats.value = refined.hairStats
        ? { ...refined.hairStats, durationMs: refined.timings.hairMattingMs }
        : null;
    }

    saveHistorySnapshot();

    const id = `sam-${Date.now()}-${++samPointSequence}`;
    const patch = bgRemovalEngine.installSamRefinedResult(
      {
        id,
        op,
        logits: result.logits,
        logitWidth: result.logitWidth,
        logitHeight: result.logitHeight,
        reshapedSize: result.reshapedSize,
        padSize: result.padSize,
      },
      refined.objectAlpha,
      refined.bbox,
      refined.rgba
    );

    if (!patch) {
      toast.error("La máscara refinada no coincide con el tamaño de la imagen.");
      return;
    }

    samPoints.value = [
      ...samPoints.value,
      { id, x: imgX, y: imgY, action: op },
    ];

    console.debug("[bgRemovalStore] SAM refine timings (ms):", refined.timings);

    recomputeSharedMask();
    scheduleSyncResult(imageId, 150);
  } catch (err: any) {
    if (err instanceof RefineCancelledError) {
      return;
    }

    console.error("[bgRemovalStore] SlimSAM segment error:", err);

    // The worker may have evicted this image's embeddings; force a re-encode
    // on the next click instead of failing forever.
    if (err?.code === "encode") {
      samEmbeddingStatus.value = "idle";
      samEmbeddingImageId = null;
    }

    toast.error(`No se pudo segmentar: ${err?.message || "Error de inferencia"}`);
  } finally {
    isSamProcessing.value = false;
    samEncodingPercent.value = null;
    if (useHair) {
      const run = hairRun;
      setTimeout(() => {
        if (run === hairLoaderRun) isHairRefining.value = false;
      }, HAIR_LOADER_MIN_MS);
    }
  }
}

export async function removeSamPoint(id: string, imageId: string): Promise<void> {
  if (isSamProcessing.value) return;

  isSamProcessing.value = true;
  try {
    // Keep the refined alpha so the untouched area survives the re-refinement.
    const previousAlpha = bgRemovalEngine.getAlphaFloat32();
    saveHistorySnapshot();
    clearSamHover();
    const removed = bgRemovalEngine.removeSamOperation(id);
    if (!removed) return;
    samPoints.value = samPoints.value.filter((p) => p.id !== id);
    recomputeSharedMask();
    await refineCombinedSamMask(
      imageId,
      { x: removed.x, y: removed.y, width: removed.w, height: removed.h },
      previousAlpha ?? undefined
    );
  } finally {
    isSamProcessing.value = false;
  }
}

export async function clearSamPoints(imageId: string): Promise<void> {
  if (samPoints.value.length === 0) return;

  isSamProcessing.value = true;
  try {
    saveHistorySnapshot();
    clearSamHover();
    bgRemovalEngine.clearSamOperations();
    samPoints.value = [];
    recomputeSharedMask();
    scheduleSyncResult(imageId, 150);
  } finally {
    isSamProcessing.value = false;
  }
}

export function clearResult(imageId: string): void {
  const existing = results.value[imageId];
  if (existing) {
    if (existing.url) URL.revokeObjectURL(existing.url);
    const { [imageId]: _, ...rest } = results.value;
    results.value = rest;
  }
}
