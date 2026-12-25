import {
  selectedModel,
  setModel,
  activeModelMeta,
  modelStatus,
  modelCacheState,
  birefnetSupport,
  isProcessing,
  progress,
  activateModel,
  processImageWithAI,
  hardwareInfo,
  recommendedModel,
  aiBaseActive,
} from "../../../../lib/stores/bgRemovalStore";
import {
  MODEL_METADATA,
  getAvailableModels,
  type ModelType,
} from "../../../../services/bgRemovalService";
import Button from "../../../ui/Button";
import { cn } from "../../../../lib/utils";
import {
  SparklesIcon,
  CloudDownloadIcon,
  CheckCircle2Icon,
  Loader2Icon,
  ExternalLinkIcon,
  GaugeIcon,
  HardDriveDownloadIcon,
} from "lucide-preact";

interface Props {
  activeId?: string;
  file?: File;
}

export function BgRemovalAiControls({ activeId, file }: Props) {
  const currentModel = selectedModel.value;
  const status = modelStatus.value;
  const cacheState = modelCacheState.value;
  const gpuSupport = birefnetSupport.value;
  const birefnetBlocked =
    currentModel === "birefnet_lite" && gpuSupport === "unsupported";
  const processing = isProcessing.value;
  const currentProgress = progress.value;
  const meta = activeModelMeta.value;
  const hw = hardwareInfo.value;
  const models = getAvailableModels();
  const aiBase = aiBaseActive.value;

  const handleRunAI = async () => {
    if (!activeId || !file || processing) return;
    await processImageWithAI(activeId, file);
  };

  const handleDownload = () => {
    if (status === "loading" || processing || birefnetBlocked) return;
    void activateModel();
  };

  const cacheDescriptor = (() => {
    if (processing) {
      return {
        label: "Procesando",
        tone: "text-primary",
        dot: "bg-primary animate-pulse",
      };
    }
    if (status === "loading") {
      const downloading = currentProgress?.stage === "download";
      return {
        label: downloading
          ? `Descargando ${currentProgress?.percent ?? 0}%`
          : "Cargando en memoria",
        tone: downloading ? "text-info" : "text-warning",
        dot: downloading ? "bg-info" : "bg-warning",
      };
    }
    if (status === "ready") {
      return {
        label: cacheState === "cached" ? "En memoria · caché verificada" : "En memoria",
        tone: "text-primary",
        dot: "bg-primary",
      };
    }
    switch (cacheState) {
      case "checking":
        return {
          label: "Comprobando caché...",
          tone: "text-editorial/60",
          dot: "bg-editorial/40 animate-pulse",
        };
      case "cached":
        return {
          label: "En caché · no se descargará",
          tone: "text-primary",
          dot: "bg-primary",
        };
      case "unavailable":
        return {
          label: "Caché no disponible en este navegador",
          tone: "text-warning",
          dot: "bg-warning",
        };
      case "not-cached":
      case "unknown":
      default:
        return {
          label: "No descargado",
          tone: "text-editorial/60",
          dot: "bg-editorial/40",
        };
    }
  })();

  return (
    <div class="space-y-3">
      {/* Header */}
      <div class="flex items-center gap-2 px-0.5">
        <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial">
          Modelos de IA
        </span>
        <div class="h-px flex-1 bg-border-subtle" />
      </div>

      {/* Hardware summary tag */}
      <div class="p-2.5 rounded-xl bg-card/60 border border-white/5 flex items-center justify-between text-editorial/80 select-none">
        <div class="flex items-center gap-2">
          <span class="text-xs font-mono font-semibold">Tu equipo</span>
        </div>
        <span class="text-[10px] font-mono text-editorial/70 font-semibold">
          {hw.cores} núcleos • {hw.memoryGb}GB RAM
        </span>
      </div>

      {/* Model options */}
      <div class="space-y-2">
        {models.map((key) => {
          const m = MODEL_METADATA[key];
          const isSelected = currentModel === key;
          const isRecommended = recommendedModel.value === key;
          const isBiRefNet = key === "birefnet_lite";
          const selectLocked = status === "loading" || processing;

          return (
            <div
              key={key}
              onClick={() => {
                if (selectLocked) return;
                setModel(key, true);
              }}
              aria-disabled={selectLocked}
              class={cn(
                "p-3 rounded-lg border transition-all cursor-pointer select-none text-left relative",
                isSelected
                  ? "bg-primary/10 border-primary/40 ring-1 ring-primary/20 shadow-[0_0_15px_rgba(61,187,136,0.08)]"
                  : "bg-card/40 border-white/5 hover:border-white/15 hover:bg-card/70",
                selectLocked && !isSelected && "opacity-60 cursor-not-allowed"
              )}
            >
              {/* Header Row */}
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  {/* Radio indicator */}
                  <div
                    class={cn(
                      "size-3.5 rounded-full border flex items-center justify-center transition-all shrink-0",
                      isSelected
                        ? "border-primary bg-primary"
                        : "border-white/20 bg-card"
                    )}
                  >
                    {isSelected && <div class="size-1.5 rounded-full bg-obsidian" />}
                  </div>

                  <span
                    class={cn(
                      "text-xs font-mono font-bold leading-tight",
                      isSelected ? "text-primary" : "text-editorial"
                    )}
                  >
                    {m.name}
                  </span>

                  {isRecommended && (
                    <span class="text-[8px] font-mono font-bold px-1.5 py-0.2 rounded bg-primary/20 text-primary border border-primary/30 shrink-0">
                      Recomendado
                    </span>
                  )}
                </div>

                <span class="text-[11px] font-mono font-bold text-primary shrink-0">
                  {m.sizeFormatted}
                </span>
              </div>

              {/* Description */}
              <p class="text-[10px] text-editorial/65 line-clamp-2 leading-relaxed mt-2 font-body">
                {m.description}
              </p>

              {/* Bottom Metadata Tags */}
              <div class="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-white/5 text-[9px] font-mono text-editorial/50">
                <span class="truncate">{m.useCase}</span>

                <div class="flex items-center gap-2 shrink-0">
                  {isBiRefNet && (
                    <span
                      class={cn(
                        "inline-flex items-center gap-1 px-1.5 py-0.5 rounded border",
                        gpuSupport === "supported"
                          ? "text-primary border-primary/25 bg-primary/10"
                          : gpuSupport === "unsupported"
                            ? "text-warning border-warning/25 bg-warning/10"
                            : "text-editorial/60 border-white/10 bg-white/5"
                      )}
                    >
                      <GaugeIcon class="size-2.5" />
                      {gpuSupport === "supported"
                        ? "WebGPU"
                        : gpuSupport === "unsupported"
                          ? "Sin WebGPU"
                          : "Comprobando GPU"}
                    </span>
                  )}
                </div>
              </div>


            </div>
          );
        })}
      </div>

      {/* Model Status & Action Button */}
      <div class="pt-1 space-y-2.5">
        {status === "ready" ? (
          <>
            <div class="p-2.5 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-between text-primary">
              <div class="flex items-center gap-2 min-w-0">
                <CheckCircle2Icon class="size-4 shrink-0" />
                <div class="min-w-0">
                  <span class="text-xs font-mono font-medium block truncate">
                    Modelo en memoria
                  </span>
                  {currentModel === "birefnet_lite" && (
                    <span class="text-[9px] font-mono text-primary/70 block truncate">
                      {cacheState === "cached"
                        ? "Pesos verificados en caché"
                        : "Pesos en memoria (caché sin verificar)"}
                    </span>
                  )}
                </div>
              </div>
              <span class="text-[10px] font-mono opacity-80 shrink-0">
                {meta.sizeFormatted}
              </span>
            </div>

            {aiBase && (
              <div class="p-2.5 rounded-xl bg-card/60 border border-primary/25 text-[10px] font-mono text-primary/90 leading-relaxed">
                Base IA activa · refinable aquí mismo con gotero/pincel o en la
                pestaña Objeto. Volver a ejecutar reemplaza solo la base.
              </div>
            )}

            {/* DIRECT AI INFERENCE BUTTON */}
            <Button
              variant="fill"
              color="primary"
              class="w-full py-2.5 text-xs font-mono font-bold uppercase gap-2 shadow-lg"
              disabled={processing || !file}
              onClick={handleRunAI}
            >
              {processing ? (
                <>
                  <Loader2Icon class="size-4 animate-spin" />
                  <span>Segmentando con IA...</span>
                </>
              ) : (
                <>
                  <SparklesIcon class="size-4" />
                  <span>{aiBase ? "Reemplazar base con IA" : "Remover Fondo con IA"}</span>
                </>
              )}
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            color="primary"
            class="w-full py-2.5 text-xs font-mono gap-1.5"
            disabled={status === "loading" || birefnetBlocked}
            onClick={handleDownload}
          >
            {status === "loading" ? (
              <>
                <Loader2Icon class="size-3.5 animate-spin" />
                <span>
                  {currentProgress?.stage === "download"
                    ? `Descargando (${currentProgress?.percent ?? 0}%)...`
                    : "Preparando modelo..."}
                </span>
              </>
            ) : birefnetBlocked ? (
              <>
                <GaugeIcon class="size-3.5" />
                <span>Sin WebGPU</span>
              </>
            ) : cacheState === "cached" && currentModel === "birefnet_lite" ? (
              <>
                <HardDriveDownloadIcon class="size-3.5" />
                <span>Cargar desde caché ({meta.sizeFormatted})</span>
              </>
            ) : (
              <>
                <CloudDownloadIcon class="size-3.5" />
                <span>Descargar modelo ({meta.sizeFormatted})</span>
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}

export default BgRemovalAiControls;
