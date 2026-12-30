import { CloudDownloadIcon } from "lucide-preact";
import type {
  ModelCacheState,
  ModelMeta,
  ProgressEvent,
} from "../../../../services/bgRemovalService";

interface Props {
  status: "unloaded" | "loading" | "ready" | "error";
  processing: boolean;
  modelMeta: ModelMeta;
  progress: ProgressEvent | null;
  cacheState?: ModelCacheState;
}

/**
 * AI model download overlay + a discrete progress pill while inference runs.
 *
 * The particle wave itself is rendered inside `CompareCanvas` (see the
 * `overlay` prop) so it follows the current zoom/pan and never blocks the
 * pointer. This component only keeps the non-transformed chrome.
 */
export function BgRemovalOverlays({
  status,
  processing,
  modelMeta,
  progress,
  cacheState = "unknown",
}: Props) {
  const downloading = progress?.stage === "download";
  const loadingFromCache = cacheState === "cached" && !downloading;
  const downloadPercent = progress?.percent ?? (loadingFromCache ? 5 : 0);

  return (
    <>
      {/* Downloading / Initializing Model Overlay */}
      {status === "loading" && (
        <div class="absolute inset-0 z-40 flex items-center justify-center p-4 bg-obsidian/40 backdrop-blur-[1px] pointer-events-auto">
          <div class="p-5 rounded-xl bg-card/90 border border-white/15 shadow-2xl max-w-xs w-full text-center space-y-3">
            <div class="size-10 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center mx-auto text-primary">
              <CloudDownloadIcon class="size-5 animate-pulse" />
            </div>

            <div class="space-y-0.5">
              <h4 class="font-mono text-xs font-bold text-editorial">
                {downloading
                  ? "Descargando modelo de IA"
                  : loadingFromCache
                    ? "Cargando modelo desde caché"
                    : "Preparando modelo de IA"}
              </h4>
              <p class="text-[10px] font-mono text-editorial/70">
                {progress?.message ||
                  (loadingFromCache
                    ? `Leyendo pesos locales (${modelMeta.sizeFormatted})...`
                    : `Guardando en caché (${modelMeta.sizeFormatted})...`)}
              </p>
            </div>

            <div class="space-y-1.5 pt-1">
              <div class="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  class="h-full bg-primary transition-all duration-150 rounded-full"
                  style={{ width: `${Math.max(3, downloadPercent)}%` }}
                />
              </div>
              <div class="flex items-center justify-between text-[10px] font-mono text-editorial/50">
                <span>{modelMeta.name}</span>
                <span class="text-primary font-bold">{downloadPercent}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inference progress pill (non-blocking, outside the canvas transform) */}
      {processing && status !== "loading" && (
        <div class="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-2 px-3 py-1.5 rounded-full bg-obsidian/85 border border-primary/30 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.5)] max-w-[90%]">
          <span class="size-2 rounded-full bg-primary animate-pulse shrink-0 shadow-[0_0_8px_var(--color-primary)]" />
          <span class="text-[11px] font-mono text-editorial font-medium truncate">
            {progress?.message || "Recortando fondo con IA..."}
          </span>
          {typeof progress?.percent === "number" && progress.percent > 0 && (
            <span class="text-[11px] font-mono font-bold text-primary shrink-0">
              {progress.percent}%
            </span>
          )}
          {modelMeta.name && (
            <span class="hidden sm:inline text-[10px] font-mono text-editorial/50 border-l border-white/10 pl-2 shrink-0">
              {modelMeta.name}
            </span>
          )}
        </div>
      )}
    </>
  );
}

export default BgRemovalOverlays;
