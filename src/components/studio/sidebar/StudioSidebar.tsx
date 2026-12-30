import { useLocation } from "wouter-preact";
import {
  ZapIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
} from "lucide-preact";
import { cn } from "../../../lib/utils";
import {
  getToolByPath,
  isCollapsed,
  isMobileSidebarOpen,
  toggleSidebar,
  closeMobileSidebar,
  TOOLS,
} from "../../../lib/stores/index";
import { hasImages } from "../../../lib/stores/uploadedImagesStore";
import { toast } from "../../../lib/toastStore";
import { DragDimOverlay } from "../DragDimOverlay";

export function StudioSidebar() {
  const [location, setLocation] = useLocation();
  const collapsed = isCollapsed.value;
  const isMobileOpen = isMobileSidebarOpen.value;
  const active = getToolByPath(location);

  const hasAnyImages = hasImages.value;

  return (
    <>
      {/* ── Mobile Backdrop Overlay ── */}
      <div
        class={cn(
          "fixed inset-0 bg-obsidian/80 backdrop-blur-sm z-40 md:hidden transition-opacity duration-200 ease-out",
          isMobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={closeMobileSidebar}
        aria-hidden="true"
      />

      {/* ── Mobile Slide-Over Drawer ── */}
      <aside
        id="studio-mobile-drawer"
        class={cn(
          "fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] flex flex-col h-full",
          "bg-primary/30 backdrop-blur-xl border-y border-l border-white/6 border-r-0 shadow-2xl",
          "transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform md:hidden select-none",
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Mobile Header */}
        <div class="flex items-center pl-4 pr-3 pt-4 pb-3 shrink-0 border-b border-white/6">
          <a
            href="/"
            data-astro-reload
            class="flex items-center gap-2 min-w-0 hover:opacity-85 transition-opacity group"
            title="Volver al inicio"
          >
            <div class="size-6 rounded-md bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0 group-hover:border-primary/40">
              <ZapIcon class="size-3.5 fill-primary/30" />
            </div>
            <span class="font-display font-black text-xs tracking-wider text-editorial truncate">
              PIXMINIFY
            </span>
          </a>
        </div>

        {/* Mobile Tool Navigation (shares exact same curved cut-out design) */}
        <nav class="flex-1 overflow-y-auto overflow-x-hidden pt-4 pb-6 space-y-2.5 custom-scrollbar pl-3 pr-0">
          {TOOLS.map((tool) => {
            const isLocked = !hasAnyImages && tool.id !== "compressor";
            return (
              <ToolButton
                key={tool.id}
                tool={tool}
                active={active === tool.id}
                collapsed={false}
                locked={isLocked}
                onNavigate={setLocation}
              />
            );
          })}
        </nav>

        {/* Dims/blurs only the mobile drawer while dragging files */}
        <DragDimOverlay />
      </aside>

      {/* ── Desktop Docked Sidebar ── */}
      <aside
        class={cn(
          "hidden md:flex flex-col h-full bg-primary/30",
          "transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] shrink-0 select-none relative will-change-[width]",
          collapsed ? "w-12" : "w-56"
        )}
      >
        {/* Header: Logo / Brand space & Collapse toggle */}
        <div
          class={cn(
            "flex items-center pt-3.5 pb-2 px-3 shrink-0",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          {!collapsed && (
            <a
              href="/"
              data-astro-reload
              class="flex items-center gap-2 min-w-0 hover:opacity-85 transition-opacity group"
              title="Volver al inicio"
            >
              <span class="font-display font-black text-xs tracking-wider text-editorial truncate">
                PIXMINIFY
              </span>
            </a>
          )}

          <button
            type="button"
            onClick={toggleSidebar}
            class="p-1.5 rounded-lg text-editorial/70 hover:text-editorial hover:bg-white/8 transition-colors cursor-pointer shrink-0"
            aria-label={collapsed ? "Expandir barra lateral" : "Colapsar barra lateral"}
            title={collapsed ? "Expandir barra lateral" : "Colapsar barra lateral"}
          >
            {collapsed ? (
              <PanelRightCloseIcon class="size-4" />
            ) : (
              <PanelRightOpenIcon class="size-4" />
            )}
          </button>
        </div>

        {/* Desktop Tool Navigation (pl-only, no right padding to merge with page, moved down with pt-7) */}
        <nav
          class={cn(
            "flex-1 overflow-y-auto overflow-x-hidden pt-7 pb-6 space-y-2.5 custom-scrollbar pr-0",
            collapsed ? "pl-1.5" : "pl-3"
          )}
        >
          {TOOLS.map((tool) => {
            const isLocked = !hasAnyImages && tool.id !== "compressor";
            return (
              <ToolButton
                key={tool.id}
                tool={tool}
                active={active === tool.id}
                collapsed={collapsed}
                locked={isLocked}
                onNavigate={setLocation}
              />
            );
          })}
        </nav>

        {/* Dims/blurs only the sidebar while dragging files */}
        <DragDimOverlay />
      </aside>
    </>
  );
}

// ── Individual Tool Button ────────────────────────────────────────

interface ToolButtonProps {
  tool: (typeof TOOLS)[number];
  active: boolean;
  collapsed?: boolean;
  locked?: boolean;
  onNavigate: (path: string) => void;
}

function ToolButton({
  tool,
  active,
  collapsed = false,
  locked = false,
  onNavigate,
}: ToolButtonProps) {
  const Icon = tool.icon;

  const handleClick = () => {
    if (locked) {
      toast.warning("Debes subir al menos una imagen.");
      return;
    }
    onNavigate(tool.path);
    closeMobileSidebar();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      class={cn(
        "group relative flex items-center w-full select-none text-left",
        "p-1.5 rounded-l-full transition-colors duration-100 ease-out",
        locked
          ? "opacity-35 cursor-not-allowed hover:bg-transparent"
          : "cursor-pointer",
        active
          ? "bg-obsidian text-editorial z-10"
          : "text-editorial/70 hover:text-editorial hover:bg-white/8 z-0",
        collapsed ? "justify-center pr-1" : "pl-1.5 pr-2.5 gap-2"
      )}
      title={
        locked
          ? `${tool.label} (Carga una imagen en el Compresor para habilitar)`
          : tool.label
      }
    >
      {/* Inverted Curved Cutouts (always in DOM, synchronized opacity transition) */}
      <div
        class={cn(
          "sidebar-curve-top",
          active ? "opacity-100" : "opacity-0"
        )}
        aria-hidden="true"
      />
      <div
        class={cn(
          "sidebar-curve-bottom",
          active ? "opacity-100" : "opacity-0"
        )}
        aria-hidden="true"
      />

      {/* Rounded Icon Badge */}
      <div
        class={cn(
          "p-1.5 rounded-full flex items-center justify-center shrink-0 transition-all duration-100 ease-out",
          active
            ? "bg-editorial text-obsidian shadow-[0_0_12px_rgba(190,204,195,0.35)]"
            : locked
              ? "text-editorial/50"
              : "text-editorial/70 group-hover:text-editorial group-hover:scale-105"
        )}
      >
        <Icon
          class={cn(
            "size-4 transition-transform",
            active ? "text-obsidian stroke-[2.2]" : "stroke-[1.8]"
          )}
        />
      </div>

      {/* Tool Label Text */}
      {!collapsed && (
        <span
          class={cn(
            "text-xs tracking-tight truncate transition-colors duration-100 ease-out",
            active
              ? "text-editorial font-semibold"
              : locked
                ? "text-editorial/50"
                : "text-editorial/70 group-hover:text-editorial"
          )}
        >
          {tool.label}
        </span>
      )}
    </button>
  );
}
