import {
  selectedModel,
  setModel,
  activeModelMeta,
  modelStatus,
  isProcessing,
  activateModel,
  processImageWithAI,
  hardwareInfo,
  recommendedModel,
} from "../../../../lib/stores/bgRemovalStore";
import { MODEL_METADATA, type ModelType } from "../../../../services/bgRemovalService";
import Button from "../../../ui/Button";
import { cn } from "../../../../lib/utils";
import {
  SparklesIcon,
  CloudDownloadIcon,
  CheckCircle2Icon,
  Loader2Icon,
} from "lucide-preact";

interface Props {
  activeId?: string;
  file?: File;
}

export function BgRemovalAiControls({ activeId, file }: Props) {
  const currentModel = selectedModel.value;
  const status = modelStatus.value;
  const processing = isProcessing.value;
  const meta = activeModelMeta.value;
  const hw = hardwareInfo.value;

  const handleRunAI = async () => {
    if (!activeId || !file) return;
    await processImageWithAI(activeId, file);
  };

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
        {(Object.keys(MODEL_METADATA) as ModelType[]).map((key) => {
          const m = MODEL_METADATA[key];
          const isSelected = currentModel === key;
          const isRecommended = recommendedModel.value === key;

          return (
            <div
              key={key}
              onClick={() => setModel(key, true)}
              class={cn(
                "p-3 rounded-lg border transition-all cursor-pointer select-none text-left relative",
                isSelected
                  ? "bg-primary/10 border-primary/40 ring-1 ring-primary/20 shadow-[0_0_15px_rgba(61,187,136,0.08)]"
                  : "bg-card/40 border-white/5 hover:border-white/15 hover:bg-card/70"
              )}
            >
              {/* Header Row */}
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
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
                      "text-xs font-mono font-bold",
                      isSelected ? "text-primary" : "text-editorial"
                    )}
                  >
                    {m.name}
                  </span>

                  {isRecommended && (
                    <span class="text-[8px] font-mono font-bold px-1.5 py-0.2 rounded bg-primary/20 text-primary border border-primary/30">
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
              <div class="flex items-center justify-between mt-2 pt-1.5 border-t border-white/5 text-[9px] font-mono text-editorial/50">
                <span>{m.useCase}</span>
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
              <div class="flex items-center gap-2">
                <CheckCircle2Icon class="size-4 shrink-0" />
                <span class="text-xs font-mono font-medium">Modelo en memoria</span>
              </div>
              <span class="text-[10px] font-mono opacity-80">{meta.sizeFormatted}</span>
            </div>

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
                  <span>Remover Fondo con IA</span>
                </>
              )}
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            color="primary"
            class="w-full py-2.5 text-xs font-mono gap-1.5"
            disabled={status === "loading"}
            onClick={() => activateModel()}
          >
            {status === "loading" ? (
              <>
                <Loader2Icon class="size-3.5 animate-spin" />
                <span>Descargando modelo ({meta.sizeFormatted})...</span>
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
