import Button from "../../../ui/Button";
import {
  HandIcon,
  PipetteIcon,
  EraserIcon,
  BrushIcon,
  RotateCcwIcon,
  UndoIcon,
  RedoIcon,
  Columns2Icon,
  EyeIcon,
} from "lucide-preact";
import type {
  ManualTool,
  RemovalMethod,
  ViewMode,
} from "../../../../lib/stores/bgRemovalStore";

interface Props {
  method: RemovalMethod;
  currentTool: ManualTool;
  onToggleTool: (tool: ManualTool) => void;
  /** Whether the hand/pan mode is the active canvas tool. */
  handActive: boolean;
  onHandClick: () => void;
  hasEdits: boolean;
  onReset: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  viewMode: ViewMode;
  onToggleViewMode: () => void;
}

export function BgRemovalFloatingBar({
  method,
  currentTool,
  onToggleTool,
  handActive,
  onHandClick,
  hasEdits,
  onReset,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  viewMode,
  onToggleViewMode,
}: Props) {
  const isColorSection = method === "magic-wand";

  return (
    <div
      data-no-brush
      class="absolute top-10 sm:top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex items-center gap-1.5 sm:gap-2 max-w-[95vw]"
    >
      <div
        data-no-brush
        class="pointer-events-auto flex items-center gap-1 sm:gap-1.5 p-1 rounded-full bg-obsidian/92 border border-white/12 backdrop-blur-xl shadow-2xl cursor-default select-none"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
      >
        {/* ── MANO / NAVEGAR (todas las secciones) ── */}
        <div class="flex items-center gap-1">
          <Button
            class="p-1.5 rounded-full"
            type="button"
            onClick={onHandClick}
            color={handActive ? "editorial" : "neutral"}
            variant={handActive ? "solid" : "ghost"}
            title="Mano (Mover y zoom) [H]"
          >
            <HandIcon class="size-3.5" />
          </Button>
        </div>

        {/* ── (varita mágica) ── */}
        {isColorSection && (
          <>
            <div class="w-px h-4 bg-white/15 mx-0.5" />

            <div class="flex items-center gap-1">
              {/* Gotero / Varita Mágica */}
              <Button
                class="p-1.5 rounded-full"
                type="button"
                onClick={() => onToggleTool("picker")}
                color={currentTool === "picker" ? "editorial" : "neutral"}
                variant={currentTool === "picker" ? "solid" : "ghost"}
                title="Varita Mágica / Gotero de fondo [W]"
              >
                <PipetteIcon class="size-3.5" />
              </Button>

              {/* Borrador manual */}
              <Button
                class="p-1.5 rounded-full"
                type="button"
                onClick={() => onToggleTool("erase")}
                color={currentTool === "erase" ? "editorial" : "neutral"}
                variant={currentTool === "erase" ? "solid" : "ghost"}
                title="Borrador manual [B]"
              >
                <EraserIcon class="size-3.5" />
              </Button>

              {/* Restaurador manual */}
              <Button
                class="p-1.5 rounded-full"
                type="button"
                onClick={() => onToggleTool("restore")}
                color={currentTool === "restore" ? "editorial" : "neutral"}
                variant={currentTool === "restore" ? "solid" : "ghost"}
                title="Pincel restaurador [R]"
              >
                <BrushIcon class="size-3.5" />
              </Button>
            </div>
          </>
        )}

        {/* Separador */}
        <div class="w-px h-4 bg-white/15 mx-0.5" />
        {/* ── HISTORIAL (antes/despues) ── */}
        <div class="flex items-center gap-1">
          <Button
            class="p-1.5 rounded-full disabled:opacity-30 disabled:pointer-events-none"
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            variant="ghost"
            title="Deshacer (Ctrl+Z)"
          >
            <UndoIcon class="size-3.5" />
          </Button>

          <Button
            class="p-1.5 rounded-full disabled:opacity-30 disabled:pointer-events-none"
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            variant="ghost"
            title="Rehacer (Ctrl+Y)"
          >
            <RedoIcon class="size-3.5" />
          </Button>
        </div>

        {/* Separador */}
        <div class="w-px h-4 bg-white/15 mx-0.5" />
        {/* ── MODO DE VISTA (ANTES/DESPUÉS · DIVIDIR/RECORTE) ── */}
        <Button
          class="p-1.5 rounded-full text-[11px] font-mono"
          type="button"
          onClick={onToggleViewMode}
          variant={viewMode === "split" ? "solid" : "ghost"}
          color={viewMode === "split" ? "editorial" : "neutral"}
          title={
            viewMode === "split"
              ? "Vista dividida (Antes/Después)"
              : "Ver solo recorte sin fondo"
          }
        >
          {viewMode === "split" ? (
            <>
              <Columns2Icon class="size-3.5 sm:size-3" />
              <span class="hidden translate-y-0.5 sm:inline">Dividir</span>
            </>
          ) : (
            <>
              <EyeIcon class="size-3.5 sm:size-3" />
              <span class="hidden translate-y-0.5 sm:inline">Recorte</span>
            </>
          )}
        </Button>

        {/* Separador */}
        <div class="w-px h-4 bg-white/15 mx-0.5" />
        {/* ── RESTAURAR / REINICIAR CAMBIOS (todas las secciones) ── */}
        <Button
          type="button"
          class="p-1.5 rounded-full disabled:opacity-30 disabled:pointer-events-none"
          color="destructive"
          variant="soft"
          disabled={!hasEdits}
          title="Reiniciar todos los cambios de fondo"
          onClick={onReset}
        >
          <RotateCcwIcon class="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

export default BgRemovalFloatingBar;
