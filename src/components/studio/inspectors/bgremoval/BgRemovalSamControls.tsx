import {
  activateSam,
  clearSamPoints,
  isSamProcessing,
  isHairRefining,
  hairRefineStats,
  removeSamPoint,
  samAction,
  samCacheState,
  samEmbeddingStatus,
  samEncodingPercent,
  samHover,
  samPoints,
  samProgress,
  samStatus,
  samHairMatting,
  setSamAction,
  setSamHairMatting,
  type SamAction,
} from "../../../../lib/stores/bgRemovalStore";
import { cn } from "../../../../lib/utils";
import Button from "../../../ui/Button";
import { Toggle } from "../../../ui/Toggle";
import {
  CloudDownloadIcon,
  HardDriveDownloadIcon,
  Loader2Icon,
  MinusIcon,
  PlusIcon,
  ScanSearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-preact";

interface Props {
  activeId?: string;
  file?: File;
}

const CACHE_LABEL: Record<
  string,
  { label: string; tone: string; dot: string }
> = {
  checking: {
    label: "Comprobando caché...",
    tone: "text-editorial/60",
    dot: "bg-editorial/40 animate-pulse",
  },
  cached: {
    label: "En caché · no se descargará",
    tone: "text-primary",
    dot: "bg-primary",
  },
  "not-cached": {
    label: "No descargado",
    tone: "text-editorial/60",
    dot: "bg-editorial/40",
  },
  unavailable: {
    label: "Caché no disponible",
    tone: "text-warning",
    dot: "bg-warning",
  },
  unknown: {
    label: "No descargado",
    tone: "text-editorial/60",
    dot: "bg-editorial/40",
  },
};

function ActionPill({
  action,
  active,
  onClick,
}: {
  action: SamAction;
  active: boolean;
  onClick: () => void;
}) {
  const isAdd = action === "add";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={
        isAdd
          ? "+ Conservar: aísla el objeto cliqueado y quita su alrededor"
          : "- Quitar: elimina el objeto cliqueado de la máscara"
      }
      class={cn(
        "flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-[11px] font-mono font-bold transition-all cursor-pointer select-none",
        isAdd
          ? active
            ? "bg-primary/20 border-primary/45 text-primary shadow-[0_0_14px_rgba(61,187,136,0.12)]"
            : "bg-card/60 border-white/10 text-editorial/60 hover:text-primary hover:border-primary/30"
          : active
            ? "bg-destructive/20 border-destructive/45 text-destructive shadow-[0_0_14px_rgba(199,92,92,0.12)]"
            : "bg-card/60 border-white/10 text-editorial/60 hover:text-destructive hover:border-destructive/30"
      )}
    >
      {isAdd ? <PlusIcon class="size-3.5" /> : <MinusIcon class="size-3.5" />}
      <span>{isAdd ? "Conservar" : "Quitar"}</span>
    </button>
  );
}

export function BgRemovalSamControls({ activeId }: Props) {
  const status = samStatus.value;
  const cacheState = samCacheState.value;
  const currentProgress = samProgress.value;
  const embedding = samEmbeddingStatus.value;
  const encodingPercent = samEncodingPercent.value;
  const processing = isSamProcessing.value;
  const action = samAction.value;
  const points = samPoints.value;
  const hover = samHover.value;
  const hairMatting = samHairMatting.value;
  const hairRefining = isHairRefining.value;
  const hairStats = hairRefineStats.value;

  const cacheInfo = CACHE_LABEL[cacheState] ?? CACHE_LABEL.unknown;
  const downloading = currentProgress?.stage === "download";
  const loading = status === "loading";

  const statusDescriptor = (() => {
    if (processing) {
      return {
        label: "Segmentando...",
        tone: "text-primary",
        dot: "bg-primary animate-pulse",
      };
    }
    if (embedding === "encoding") {
      return {
        label: `Preparando imagen${encodingPercent ? ` · ${encodingPercent}%` : "..."}`,
        tone: "text-info",
        dot: "bg-info animate-pulse",
      };
    }
    if (loading) {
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
        label:
          cacheState === "cached"
            ? "En memoria · caché verificada"
            : "En memoria",
        tone: "text-primary",
        dot: "bg-primary",
      };
    }
    if (status === "error") {
      return {
        label: "Error de carga",
        tone: "text-destructive",
        dot: "bg-destructive",
      };
    }
    return cacheInfo;
  })();

  const handleDownload = () => {
    if (loading) return;
    void activateSam();
  };

  return (
    <div class="space-y-3">
      {/* Header */}
      <div class="flex items-center gap-2 px-0.5">
        <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial">
          Selector de objetos
        </span>
        <div class="h-px flex-1 bg-border-subtle" />
      </div>

      {/* Model card */}
      <div class="p-3 rounded-lg border bg-card/40 border-white/5 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <div class="size-7 rounded-lg bg-primary/12 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <ScanSearchIcon class="size-3.5" />
            </div>
            <div class="min-w-0">
              <span class="text-xs font-mono font-bold text-editorial leading-tight block truncate">
                SlimSAM-77
              </span>
              <span class="text-[9px] font-mono text-editorial/50 block truncate">
                Detección en tiempo real · quantized
              </span>
            </div>
          </div>
          <span class="text-[11px] font-mono font-bold text-primary shrink-0">
            ~14 MB
          </span>
        </div>

        <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-white/5">
          <span
            class={cn(
              "inline-flex items-center gap-1.5 text-[9px] font-mono min-w-0",
              statusDescriptor.tone
            )}
          >
            <span class={cn("size-1.5 rounded-full shrink-0", statusDescriptor.dot)} />
            <span class="truncate">{statusDescriptor.label}</span>
          </span>
          {status === "ready" && hover && (
            <span class="text-[9px] font-mono text-primary/70 shrink-0">
              {Math.round(hover.score * 100)}% conf.
            </span>
          )}
        </div>

        {/* Download progress */}
        {loading && downloading && (
          <div class="space-y-1 pt-1">
            <div class="w-full h-1 bg-white/10 rounded-full overflow-hidden">
              <div
                class="h-full bg-primary transition-all duration-150 rounded-full"
                style={{ width: `${Math.max(3, currentProgress?.percent ?? 0)}%` }}
              />
            </div>
            <p class="text-[9px] font-mono text-editorial/50 truncate">
              {currentProgress?.message || "Descargando pesos..."}
            </p>
          </div>
        )}
      </div>

      {/* Download / ready state */}
      {status !== "ready" ? (
        <Button
          variant="outline"
          color="primary"
          class="w-full py-2.5 text-xs font-mono gap-1.5"
          disabled={loading}
          onClick={handleDownload}
        >
          {loading ? (
            <>
              <Loader2Icon class="size-3.5 animate-spin" />
              <span>
                {downloading
                  ? `Descargando (${currentProgress?.percent ?? 0}%)...`
                  : "Preparando modelo..."}
              </span>
            </>
          ) : cacheState === "cached" ? (
            <>
              <HardDriveDownloadIcon class="size-3.5" />
              <span>Cargar desde caché</span>
            </>
          ) : (
            <>
              <CloudDownloadIcon class="size-3.5" />
              <span>Descargar modelo (~14 MB)</span>
            </>
          )}
        </Button>
      ) : (
        <>
          {/* Action selector */}
          <div class="flex gap-2">
            <ActionPill
              action="add"
              active={action === "add"}
              onClick={() => setSamAction("add")}
            />
            <ActionPill
              action="subtract"
              active={action === "subtract"}
              onClick={() => setSamAction("subtract")}
            />
          </div>

          <p class="text-[10px] font-body text-editorial/55 leading-relaxed px-0.5">
            {action === "add"
              ? "Clic en el objeto: lo conserva y elimina todo lo demás."
              : "Clic en el objeto: lo elimina de la máscara."}
          </p>

          <div class="relative p-2.5 pb-6 rounded-lg border bg-card/40 border-white/5">
            <Toggle
              label="Refinar pelo (beta)"
              checked={hairMatting}
              onChange={setSamHairMatting}
            />
            <p class="text-[9px] font-mono text-editorial/45 leading-relaxed mt-1">
              Matting sobre la línea de color del borde. Se aplica en el
              siguiente clic sobre la imagen.
            </p>
            <span class="absolute bottom-1.5 right-2 flex items-center gap-1 rounded-full bg-card/90 border border-white/10 px-1.5 py-0.5 text-[8px] font-mono text-editorial/70">
              {hairRefining ? (
                <>
                  <Loader2Icon class="size-2.5 animate-spin text-primary" />
                  <span class="text-primary">matting…</span>
                </>
              ) : hairMatting && hairStats ? (
                <>
                  <span
                    class={cn(
                      "size-1.5 rounded-full",
                      hairStats.changedPixels > 0 ? "bg-primary" : "bg-editorial/30"
                    )}
                  />
                  {hairStats.changedPixels > 0
                    ? `${hairStats.changedPixels.toLocaleString("es-ES")} px`
                    : "sin cambios"}{" "}
                  · {Math.round(hairStats.durationMs)} ms
                </>
              ) : hairMatting ? (
                "al siguiente clic"
              ) : (
                "desactivado"
              )}
            </span>
          </div>

          {/* Marked objects */}
          <div class="space-y-2 pt-0.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 px-0.5 min-w-0">
                <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial truncate">
                  Objetos ({points.length})
                </span>
                <div class="h-px flex-1 bg-border-subtle" />
              </div>

              {points.length > 0 && (
                <Button
                  type="button"
                  onClick={() => clearSamPoints(activeId || "")}
                  class="gap-1 text-[10px] shrink-0"
                  variant="soft"
                  color="destructive"
                >
                  <Trash2Icon class="size-3" />
                  <span>Limpiar</span>
                </Button>
              )}
            </div>

            {points.length === 0 ? (
              <p class="text-[10px] font-mono text-editorial/45 px-0.5">
                Mueve el cursor sobre la imagen para previsualizar.
              </p>
            ) : (
              <div class="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto custom-scrollbar p-1 rounded-lg bg-card/30 border border-white/5">
                {points.map((point, index) => {
                  const isAdd = point.action === "add";
                  return (
                    <div
                      key={point.id}
                      class={cn(
                        "flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg border text-[10px] font-mono",
                        isAdd
                          ? "bg-primary/10 border-primary/25 text-primary"
                          : "bg-destructive/10 border-destructive/25 text-destructive"
                      )}
                      title={`Objeto ${index + 1} · ${isAdd ? "Conservar" : "Quitar"}`}
                    >
                      {isAdd ? (
                        <PlusIcon class="size-2.5 shrink-0" />
                      ) : (
                        <MinusIcon class="size-2.5 shrink-0" />
                      )}
                      <span>#{index + 1}</span>
                      <Button
                        type="button"
                        onClick={() => removeSamPoint(point.id, activeId || "")}
                        color="destructive"
                        variant="ghost"
                        class="rounded-full p-0.5"
                        title="Eliminar este objeto"
                      >
                        <XIcon class="size-2.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default BgRemovalSamControls;
