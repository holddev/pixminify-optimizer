import { Switch, Route } from "wouter-preact";
import { SlidersHorizontalIcon } from "lucide-preact";
import {
  activeTool,
  isInspectorOpen,
  removalMethod,
  activeCropTab,
} from "../../../lib/stores/index";
import { cn } from "../../../lib/utils";
import { CompressorInspector } from "./CompressorInspector";
import { BgRemovalInspector } from "./BgRemovalInspector";
import { BatchInspector } from "./BatchInspector";
import { CropWatermarkInspector } from "./CropWatermarkInspector";
import { FaviconsInspector } from "./FaviconsInspector";

function InspectorHeaderTitle() {
  const tool = activeTool.value;

  if (tool === "remove-bg") {
    const method = removalMethod.value;
    if (method === "magic-wand") return <>Ajustes de Gotero</>;
    if (method === "sam") return <>Selector de Objetos</>;
    return <>Ajustes de Modelo IA</>;
  }

  if (tool === "crop") {
    return (
      <>
        {activeCropTab.value === "crop"
          ? "Ajustes de Recorte"
          : "Ajustes de Marca de Agua"}
      </>
    );
  }

  if (tool === "favicons") return <>Ajustes de Favicons & PWA</>;

  return <>Ajustes de Optimización</>;
}

function StudioInspectorRoutes() {
  return (
    <Switch>
      <Route path="/" component={CompressorInspector} />
      <Route path="/compressor" component={CompressorInspector} />
      <Route path="/remove-bg" component={BgRemovalInspector} />
      <Route path="/batch" component={BatchInspector} />
      <Route path="/crop" component={CropWatermarkInspector} />
      <Route path="/favicons" component={FaviconsInspector} />
      <Route component={CompressorInspector} />
    </Switch>
  );
}

/**
 * Responsive Studio inspector container (floating card on mobile, collapsible
 * side column on desktop) with route-matched tool controls.
 */
export function StudioInspectorPanel() {
  const inspectorOpen = isInspectorOpen.value;

  return (
    <aside
      class={cn(
        // Mobile layout: Fixed floating popover card on top of content
        "fixed right-2.5 sm:right-4 bottom-[74px] sm:bottom-[78px] z-40 flex flex-col",
        "w-[86vw] max-w-[360px] h-[68dvh] max-h-[72dvh] rounded-xl bg-card border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.85)] overflow-hidden",
        "transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[transform,opacity]",

        // Desktop layout: Relative flex sibling that pushes the workspace
        "md:relative md:inset-auto md:z-auto md:shrink-0 md:h-full md:max-h-none md:max-w-none md:shadow-lg md:border-card/80",
        "md:transition-[width,opacity] md:duration-300 md:ease-[cubic-bezier(0.16,1,0.3,1)] md:will-change-[width,opacity]",

        // Open / closed states
        inspectorOpen
          ? "translate-y-0 opacity-100 pointer-events-auto md:w-72 md:translate-y-0"
          : "translate-y-3 opacity-0 pointer-events-none md:w-0 md:translate-y-0 md:border-transparent md:shadow-none"
      )}
    >
      <div class="w-full md:w-72 flex flex-col h-full overflow-hidden shrink-0">
        {/* Unified Card Header */}
        <div class="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between shrink-0 select-none bg-card/60">
          <div class="flex items-center gap-2">
            <SlidersHorizontalIcon class="size-3.5 text-editorial" />
            <span class="text-xs font-mono uppercase tracking-wider text-editorial font-bold">
              <InspectorHeaderTitle />
            </span>
          </div>
        </div>

        {/* Bounded flex container without double scrollbar */}
        <div class="flex-1 min-h-0 flex flex-col overflow-hidden p-2.5 pb-3">
          <StudioInspectorRoutes />
        </div>
      </div>
    </aside>
  );
}
