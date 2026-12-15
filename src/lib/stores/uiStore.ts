import { signal } from "@preact/signals";
import type { ToolId, ToolDef } from "../../types";
import { ImageIcon, PackageIcon, ScissorsIcon, WandSparklesIcon, ZapIcon } from "lucide-preact";

// ── Tool Definitions ──────────────────────────────────────────────
export const TOOLS: ToolDef[] = [
  { id: "compressor", label: "Compresor", shortLabel: "Compresor", icon: ZapIcon, badge: "WASM", section: "core" },
  { id: "remove-bg", label: "Quitar Fondo", shortLabel: "Fondo", icon: WandSparklesIcon, section: "core" },
  { id: "batch", label: "Proceso por Lotes", shortLabel: "Lotes", icon: PackageIcon, badge: "MULTI", section: "core" },
  { id: "crop", label: "Recorte & Marca", shortLabel: "Recorte", icon: ScissorsIcon, section: "core" },
  { id: "favicons", label: "Paquete de Favicons", shortLabel: "Favicons", icon: ImageIcon, section: "utils" },
];

// ── Core Studio Navigation & UI State ─────────────────────────────
export const activeTool = signal<ToolId>("compressor");
export const isCollapsed = signal(false);
export const isMobileSidebarOpen = signal(false);
const isDesktopInitial = typeof window !== "undefined" ? window.innerWidth >= 768 : true;
export const isInspectorOpen = signal(isDesktopInitial);
export const selectedImageId = signal<string | null>(null);

export function setActiveTool(tool: ToolId) {
  activeTool.value = tool;
  isMobileSidebarOpen.value = false;
  const isDesktop = typeof window !== "undefined" ? window.innerWidth >= 768 : true;
  isInspectorOpen.value = isDesktop;
}

export function toggleSidebar() {
  isCollapsed.value = !isCollapsed.value;
}

export function toggleMobileSidebar() {
  isMobileSidebarOpen.value = !isMobileSidebarOpen.value;
}

export function closeMobileSidebar() {
  isMobileSidebarOpen.value = false;
}

export function toggleInspector() {
  isInspectorOpen.value = !isInspectorOpen.value;
}

export function closeInspector() {
  isInspectorOpen.value = false;
}

export function selectImage(id: string | null) {
  selectedImageId.value = id;
}
