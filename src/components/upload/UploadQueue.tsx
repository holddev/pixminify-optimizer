import type { UploadedImage } from "../../lib/stores/uploadedImagesStore";
import { QueueCard } from "./QueueCard";
import { Button } from "../ui/Button";
import { Trash2, ArrowRight, Layers } from "lucide-preact";

interface UploadQueueProps {
  images: UploadedImage[];
  count: number;
  hasAny: boolean;
  onClear: () => void;
  onRemove: (id: string) => void;
  onGoToStudio: () => void;
}

export function UploadQueue({
  images,
  count,
  hasAny,
  onClear,
  onRemove,
  onGoToStudio,
}: UploadQueueProps) {
  return (
    <div class="liquid-glass-panel p-4 sm:p-5 flex flex-col justify-between gap-4 relative shadow-2xl h-full">
      {/* ── Encabezado de la cola ── */}
      <div class="flex items-center justify-between pb-2 border-b border-white/8">
        <div class="flex items-center gap-2.5">
          <h3 class="text-sm font-display font-bold text-editorial tracking-tight">
            Cola de Imágenes
          </h3>

          {hasAny && (
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-primary/15 text-text-emerald border border-primary/25">
              {count}u
            </span>
          )}
        </div>

        {hasAny && (
          <button
            type="button"
            onClick={onClear}
            class="text-xs font-mono text-text-muted hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer"
            title="Limpiar cola"
          >
            <Trash2 class="size-3.5" />
            <span>Limpiar</span>
          </button>
        )}
      </div>

      {/* ── Cuerpo: Lista de Cards o Estado Vacío ── */}
      <div class="flex-1 flex flex-col justify-center min-h-[260px] sm:min-h-[300px]">
        {hasAny ? (
          <div class="h-full max-h-[320px] sm:max-h-[360px] overflow-y-auto custom-scrollbar pr-1 flex flex-col gap-2">
            {images.map((img) => (
              <QueueCard key={img.id} image={img} onRemove={onRemove} />
            ))}
          </div>
        ) : (
          /* Estado vacío */
          <div class="flex flex-col items-center justify-center text-center p-6 sm:p-8 rounded-2xl border border-dashed border-white/10 bg-white/[0.015] my-auto gap-3">
            <div class="size-12 rounded-2xl bg-white/[0.04] border border-white/8 flex items-center justify-center text-text-muted/60 shadow-inner">
              <Layers class="size-6 stroke-[1.5]" />
            </div>
            <div class="space-y-1">
              <p class="text-sm font-display font-semibold text-editorial/80">
                Cola de imágenes vacía
              </p>
              <p class="text-xs text-text-muted max-w-xs leading-relaxed">
                Arrastra tus fotos a la zona izquierda o haz clic en examinar para verlas aquí en tiempo real.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── Pie de la cola: Acción hacia el Studio ── */}
      <div class="flex items-center justify-end pt-2 border-t border-white/8">
        <Button
          variant={hasAny ? "primary" : "glass"}
          shape="md"
          size="md"
          icon={ArrowRight}
          iconPosition="right"
          onClick={onGoToStudio}
        >
          {hasAny ? `Ir al Studio (${count})` : "Abrir Studio"}
        </Button>
      </div>
    </div>
  );
}

export default UploadQueue;
