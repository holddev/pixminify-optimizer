import { CloudDownloadIcon, Loader2Icon } from "lucide-preact";
import type { ModelMeta, ProgressEvent } from "../../../../services/bgRemovalService";

interface Props {
  status: "unloaded" | "loading" | "ready" | "error";
  processing: boolean;
  modelMeta: ModelMeta;
  progress: ProgressEvent | null;
}

export function BgRemovalOverlays({
  status,
  processing,
  modelMeta,
  progress,
}: Props) {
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
                Descargando modelo de IA
              </h4>
              <p class="text-[10px] font-mono text-editorial/70">
                {progress?.message || `Guardando en caché (${modelMeta.sizeFormatted})...`}
              </p>
            </div>

            <div class="space-y-1.5 pt-1">
              <div class="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  class="h-full bg-primary transition-all duration-150 rounded-full"
                  style={{ width: `${progress?.percent || 0}%` }}
                />
              </div>
              <div class="flex items-center justify-between text-[10px] font-mono text-editorial/50">
                <span>{modelMeta.name}</span>
                <span class="text-primary font-bold">{progress?.percent || 0}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AI Processing / Inference Phase Overlay */}
      {processing && (
        <div class="absolute inset-0 z-40 flex items-center justify-center p-4 bg-obsidian/40 backdrop-blur-[1px] pointer-events-auto">
          <div class="p-5 rounded-xl bg-card/90 border border-white/15 shadow-2xl max-w-xs w-full text-center space-y-3">
            <div class="size-10 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center mx-auto text-primary">
              <Loader2Icon class="size-5 animate-spin" />
            </div>
            <div class="space-y-0.5">
              <h4 class="font-mono text-xs font-bold text-editorial">
                Recortando fondo con IA
              </h4>
              <p class="text-[10px] font-mono text-editorial/70">
                {progress?.message || "Detectando el sujeto y afinando los bordes..."}
              </p>
            </div>

            <div class="space-y-1.5 pt-1">
              <div class="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  class="h-full bg-primary transition-all duration-300 rounded-full"
                  style={{ width: `${progress?.percent ?? 20}%` }}
                />
              </div>
              <div class="flex items-center justify-between text-[10px] font-mono text-editorial/50">
                <span>{modelMeta.name}</span>
                <span class="text-primary font-bold">{progress?.percent ?? 20}%</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default BgRemovalOverlays;
