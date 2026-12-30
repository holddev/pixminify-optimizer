import { useRef } from "preact/hooks";
import {
  isMobileSidebarOpen,
  toggleMobileSidebar,
} from "../../../lib/stores/index";
import { cn } from "../../../lib/utils";

/**
 * Mobile edge menu tab with swipe-to-open/close and tap toggle.
 */
export function MobileMenuTab() {
  const mobileSidebarOpen = isMobileSidebarOpen.value;

  const menuDragStartX = useRef<number | null>(null);
  const menuDragged = useRef(false);

  const handleMenuPointerDown = (e: PointerEvent) => {
    menuDragStartX.current = e.clientX;
    menuDragged.current = false;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      // Synthetic or unsupported pointer: tap handling still applies.
    }
  };

  const handleMenuPointerMove = (e: PointerEvent) => {
    if (menuDragStartX.current === null) return;
    const dx = e.clientX - menuDragStartX.current;
    if (!mobileSidebarOpen && dx > 56) {
      menuDragged.current = true;
      toggleMobileSidebar();
    } else if (mobileSidebarOpen && dx < -56) {
      menuDragged.current = true;
      toggleMobileSidebar();
    }
  };

  const handleMenuPointerEnd = (e: PointerEvent) => {
    if (
      menuDragStartX.current !== null &&
      Math.abs(e.clientX - menuDragStartX.current) > 56
    ) {
      menuDragged.current = true;
    }
    menuDragStartX.current = null;
  };

  const handleMenuClick = () => {
    if (menuDragged.current) {
      menuDragged.current = false;
      return;
    }
    toggleMobileSidebar();
  };

  return (
    <div
      class="fixed left-0 top-24 z-[60] md:hidden transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
      style={{
        transform: mobileSidebarOpen
          ? "translateX(min(16rem, 85vw))"
          : "translateX(0px)",
      }}
    >
      <button
        type="button"
        onClick={handleMenuClick}
        onPointerDown={handleMenuPointerDown}
        onPointerMove={handleMenuPointerMove}
        onPointerUp={handleMenuPointerEnd}
        onPointerCancel={handleMenuPointerEnd}
        aria-expanded={mobileSidebarOpen}
        aria-controls="studio-mobile-drawer"
        aria-label={mobileSidebarOpen ? "Cerrar menú" : "Abrir menú"}
        title={mobileSidebarOpen ? "Cerrar menú" : "Abrir menú"}
        class={cn(
          "relative touch-none block h-14 w-4 rounded-r-xl border-r border-white/20 shadow-[3px_0_12px_rgba(0,0,0,0.45)] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          mobileSidebarOpen
            ? "bg-editorial"
            : "bg-editorial/85 menu-tab-blink"
        )}
      >
        <div class="absolute top-1/2 -translate-y-1/2 right-1/2 translate-x-1/2 rounded-full bg-black h-9 w-[4.7px]" />
      </button>
    </div>
  );
}
