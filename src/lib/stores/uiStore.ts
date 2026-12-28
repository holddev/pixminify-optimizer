import { signal } from "@preact/signals";
import type { ToolId, ToolDef } from "../../types";
import { ImageIcon, PackageIcon, ScissorsIcon, WandSparklesIcon, ZapIcon } from "lucide-preact";

// ── Studio Routing Base & Tool Definitions ────────────────────────
export const STUDIO_BASE = "/studio";

export const TOOLS: ToolDef[] = [
  { id: "compressor", path: "/", label: "Compresor", shortLabel: "Compresor", icon: ZapIcon, badge: "WASM", section: "core" },
  { id: "remove-bg", path: "/remove-bg", label: "Quitar Fondo", shortLabel: "Fondo", icon: WandSparklesIcon, section: "core" },
  { id: "batch", path: "/batch", label: "Proceso por Lotes", shortLabel: "Lotes", icon: PackageIcon, badge: "MULTI", section: "core" },
  { id: "crop", path: "/crop", label: "Recorte & Marca", shortLabel: "Recorte", icon: ScissorsIcon, section: "core" },
  { id: "favicons", path: "/favicons", label: "Paquete de Favicons", shortLabel: "Favicons", icon: ImageIcon, section: "utils" },
];

export function getToolByPath(rawPath: string): ToolId {
  const normalized = rawPath.replace(/\/+$/, "") || "/";
  if (normalized === "/" || normalized === "/compressor") return "compressor";
  const match = TOOLS.find((t) => t.path === normalized);
  return match ? match.id : "compressor";
}

// ── Core Studio Navigation & UI State ─────────────────────────────
export const activeTool = signal<ToolId>("compressor");
export const isCollapsed = signal(false);
export const isMobileSidebarOpen = signal(false);
const isDesktopInitial = typeof window !== "undefined" ? window.innerWidth >= 768 : true;
export const isInspectorOpen = signal(isDesktopInitial);
export const selectedImageId = signal<string | null>(null);

export function syncActiveTool(tool: ToolId) {
  if (activeTool.value === tool) return;
  activeTool.value = tool;
  isMobileSidebarOpen.value = false;
  const isDesktop = typeof window !== "undefined" ? window.innerWidth >= 768 : true;
  isInspectorOpen.value = isDesktop;
}

export function setActiveTool(tool: ToolId) {
  syncActiveTool(tool);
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
