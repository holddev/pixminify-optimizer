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
  ViewMode,
} from "../../../../lib/stores/bgRemovalStore";

interface Props {
  method: "magic-wand" | "ai";
  currentTool: ManualTool;
  onToggleTool: (tool: ManualTool) => void;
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
  hasEdits,
  onReset,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  viewMode,
  onToggleViewMode,
}: Props) {
  return (
    <div
      data-no-brush
      class="absolute top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex items-center gap-2 max-w-[95vw]"
    >
      <div
        data-no-brush
        class="pointer-events-auto flex items-center gap-1.5 p-1 rounded-full bg-obsidian/92 border border-white/12 backdrop-blur-xl shadow-2xl cursor-default select-none"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
      >
        {/* ── TOOL SELECTION ── */}
        <div class="flex items-center gap-1">
          {/* Mano / Navegar */}
          <Button
            class="p-1.5 rounded-full"
            type="button"
            onClick={() => onToggleTool("none")}
            color={currentTool === "none" ? "editorial" : "neutral"}
            variant={currentTool === "none" ? "solid" : "ghost"}
            title="Mano (Mover y zoom) [H]"
          >
            <HandIcon class="size-3.5" />
          </Button>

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

        {/* Separador */}
        <div class="w-px h-4 bg-white/15 mx-0.5" />

        {/* ── HISTORIAL (UNDO / REDO) ── */}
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

        {/* ── MODO DE VISTA (DIVIDIR / SOLO RECORTE) ── */}
        <Button
          class="p-1.5 rounded-full text-[11px] font-mono gap-1"
          type="button"
          onClick={onToggleViewMode}
          variant={viewMode === "split" ? "solid" : "ghost"}
          color={viewMode === "split" ? "editorial" : "neutral"}
          title={viewMode === "split" ? "Vista dividida (Antes/Después)" : "Ver solo recorte sin fondo"}
        >
          {viewMode === "split" ? (
            <>
              <Columns2Icon class="size-3.5 sm:size-3" />
              <span class="hidden sm:inline">Dividir</span>
            </>
          ) : (
            <>
              <EyeIcon class="size-3.5 sm:size-3" />
              <span class="hidden sm:inline">Recorte</span>
            </>
          )}
        </Button>

        {/* ── RESET / REINICIAR CAMBIOS ── */}
        {hasEdits && (
          <>
            <div class="w-px h-4 bg-white/15 mx-0.5" />
            <Button
              type="button"
              class="p-1.5 rounded-full"
              color="destructive"
              variant="soft"
              title="Reiniciar todos los cambios de fondo"
              onClick={onReset}
            >
              <RotateCcwIcon class="size-3.5" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export default BgRemovalFloatingBar;
