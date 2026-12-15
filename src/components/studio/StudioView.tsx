import { useCallback, useRef } from "preact/hooks";
import {
  uploadedImages,
  hasImages,
  addImages,
} from "../../lib/stores/uploadedImagesStore";
import { toast } from "../../lib/toastStore";
import {
  activeTool,
  isInspectorOpen,
  isMobileSidebarOpen,
  toggleInspector,
  closeInspector,
  toggleMobileSidebar,
  compressorSettings,
  currentCompressionResult,
  isCompressing,
  selectedImageId,
  results as bgResults,
  isProcessing as isBgProcessing,
  removalMethod,
  engineImageId,
  activeCropTab,
  isProcessingCrop,
  isGeneratingFavicons,
  faviconAppearance,
  faviconManifest,
  faviconPackageOptions,
} from "../../lib/stores/index";
import { cn } from "../../lib/utils";
import { useGlobalDropzone } from "../../hooks/useGlobalDropzone";
import { DragDimOverlay } from "./DragDimOverlay";

import { StudioSidebar } from "./sidebar/StudioSidebar";

// Workspaces
import { CompressorWorkspace } from "./workspace/CompressorWorkspace";
import { BgRemovalWorkspace } from "./workspace/BgRemovalWorkspace";
import { BatchWorkspace } from "./workspace/BatchWorkspace";
import { BatchStrip } from "./workspace/BatchStrip";
import { BatchBottomBar } from "./workspace/batch/BatchBottomBar";
import { CropWatermarkWorkspace } from "./workspace/CropWatermarkWorkspace";
import { FaviconsWorkspace } from "./workspace/FaviconsWorkspace";

// Utils
import { downloadCurrentImage, downloadCurrentCropWatermark } from "../../utils/download";
import { bgRemovalEngine } from "../../services/bgRemovalEngine";
import { faviconEngine } from "../../services/faviconEngine";

// Inspectors
import { CompressorInspector } from "./inspectors/CompressorInspector";
import { BgRemovalInspector } from "./inspectors/BgRemovalInspector";
import { BatchInspector } from "./inspectors/BatchInspector";
import { CropWatermarkInspector } from "./inspectors/CropWatermarkInspector";
import { FaviconsInspector } from "./inspectors/FaviconsInspector";

import {
  ImageIcon,
  ZapIcon,
  SlidersHorizontalIcon,
  XIcon,
  FolderDownIcon,
} from "lucide-preact";

// ── File Validation ───────────────────────────────────────────────

const ACCEPTED_MIME_TYPES =
  "image/jpeg,image/png,image/webp,image/avif,image/heic,image/tiff,image/svg+xml";
const ALLOWED_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
  "heic",
  "tiff",
  "svg",
];

function isValidImage(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (ALLOWED_EXTENSIONS.includes(ext)) return true;
  if (file.type && ACCEPTED_MIME_TYPES.includes(file.type.toLowerCase()))
    return true;
  return false;
}

// ── Main Component ────────────────────────────────────────────────

export default function StudioView() {
  const hasAny = hasImages.value;
  const tool = activeTool.value;
  const inspectorOpen = isInspectorOpen.value;
  const mobileSidebarOpen = isMobileSidebarOpen.value;

  // Edge menu tab swipe: drag right to open / left to close (tap still works).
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
    // A swipe already toggled the drawer; swallow the trailing click.
    if (menuDragged.current) {
      menuDragged.current = false;
      return;
    }
    toggleMobileSidebar();
  };

  const handleFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    const validFiles = list.filter(isValidImage);
    const rejectedCount = list.length - validFiles.length;

    if (validFiles.length > 0) {
      addImages(validFiles);
    }

    if (rejectedCount > 0) {
      toast.error(
        `${rejectedCount} ${rejectedCount === 1 ? "archivo no es compatible" : "archivos no son compatibles"}`
      );
    }
  }, []);

  // Drop image files anywhere on the studio to upload them.
  useGlobalDropzone({ onFilesSelected: handleFiles });

  const handleDownloadCutout = useCallback(async () => {
    const activeId = selectedImageId.value;
    const selected =
      uploadedImages.value.find((i) => i.id === activeId) || uploadedImages.value[0];
    if (!selected) return;

    // The engine is the single source of truth: export the current shared
    // mask (AI base + wand + SAM + brush). The cached blob is only a fallback
    // for images the engine has not loaded.
    let blob: Blob | null = null;
    if (
      bgRemovalEngine.isReady &&
      bgRemovalEngine.hasEdits &&
      engineImageId.value === selected.id
    ) {
      blob = await bgRemovalEngine.exportBlob();
    }
    if (!blob) {
      blob = bgResults.value[selected.id]?.blob ?? null;
    }
    if (!blob) {
      toast.error("No hay recorte para descargar");
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const baseName = selected.name.replace(/\.[^/.]+$/, "") || "cutout";
    a.download = `${baseName}_sin_fondo.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("Imagen sin fondo descargada.");
  }, []);

  const handleDownloadFaviconsZip = useCallback(async () => {
    const activeId = selectedImageId.value;
    const selected =
      uploadedImages.value.find((i) => i.id === activeId) || uploadedImages.value[0];
    if (!selected?.previewUrl) return;

    try {
      isGeneratingFavicons.value = true;
      const img = await faviconEngine.loadImage(selected.previewUrl);
      const baseName = selected.name.replace(/\.[^/.]+$/, "") || "favicons";

      await faviconEngine.downloadPackageZip(
        img,
        faviconAppearance.value,
        faviconManifest.value,
        faviconPackageOptions.value,
        baseName
      );

      toast.success("Paquete de favicons descargado con éxito.");
    } catch (err) {
      console.error(err);
      toast.error("Error al generar el archivo ZIP de favicons");
    } finally {
      isGeneratingFavicons.value = false;
    }
  }, []);

  // ── Active Workspace ──────────────────────────────────────────
  const renderWorkspace = () => {
    switch (tool) {
      case "compressor":
        return <CompressorWorkspace onFilesSelected={handleFiles} />;
      case "remove-bg":
        return <BgRemovalWorkspace onFilesSelected={handleFiles} />;
      case "batch":
        return <BatchWorkspace onFilesSelected={handleFiles} />;
      case "crop":
        return <CropWatermarkWorkspace onFilesSelected={handleFiles} />;
      case "favicons":
        return <FaviconsWorkspace onFilesSelected={handleFiles} />;
      default:
        // Placeholder for tools not yet implemented
        return (
          <div class="flex-1 h-full flex items-center justify-center rounded-2xl border border-border-glass bg-obsidian-light/50 backdrop-blur-xl">
            <div class="text-center space-y-2">
              <p class="text-text-muted font-mono text-sm">
                🚧 Herramienta en desarrollo
              </p>
              <p class="text-text-secondary text-xs">
                Esta herramienta estará disponible próximamente.
              </p>
            </div>
          </div>
        );
    }
  };

  const renderInspector = () => {
    switch (tool) {
      case "compressor":
        return <CompressorInspector />;
      case "remove-bg":
        return <BgRemovalInspector />;
      case "batch":
        return <BatchInspector />;
      case "crop":
        return <CropWatermarkInspector />;
      case "favicons":
        return <FaviconsInspector />;
      default:
        return (
          <div class="flex-1 flex items-center justify-center">
            <p class="text-text-muted text-xs font-mono">
              Sin opciones disponibles
            </p>
          </div>
        );
    }
  };

  // ── Full Studio Layout ────────────────────────────────────────
  return (
    <div class="h-[100dvh] max-h-[100dvh] flex flex-col bg-obsidian text-text-primary overflow-hidden font-body relative">
      {/* Background atmosphere radial glow */}
      <div class="absolute inset-0 bg-radial-emerald pointer-events-none opacity-30 z-0" aria-hidden="true" />

      {/* Floating Mobile Controls */}
      {/* Mobile Menu Tab: iconless blinking edge block below the top
          label/control row. It keeps the top-left corner free (labels stay
          untouched) and, when the drawer opens, travels to its right edge.
          Tap or swipe it to toggle the drawer. */}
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
          <div class="absolute top-1/2 -translate-y-1/2 right-1/2 translate-x-1/2 rounded-full bg-black h-9 w-[4.7px]"></div>
        </button>
      </div>



      {/* Body: Sidebar + Workspace + Inspector */}
      <div class="flex-1 flex overflow-hidden relative gap-1.5 max-w-full">
        {/* Sidebar */}
        <StudioSidebar />

        <div class="flex-1 min-w-0 flex flex-col overflow-hidden gap-1 p-1.5">
          {/* Top Row: Main Workspace + Inspector */}
          <div class="flex-1 min-h-0 flex overflow-hidden gap-1.5 relative">
            {/* Main content area: Workspace (center) */}
            <div class="flex-1 min-w-0 overflow-hidden flex flex-col relative">
              {renderWorkspace()}
            </div>

            {/* Unified Inspector Container: Mobile Popover on top & Desktop Flex Column that pushes content */}
            <aside
              class={cn(
                // 📱 Mobile layout: Fixed floating popover card on top of content
                "fixed right-2.5 sm:right-4 bottom-[74px] sm:bottom-[78px] z-40 flex flex-col",
                "w-[86vw] max-w-[360px] h-[68dvh] max-h-[72dvh] rounded-xl bg-card border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.85)] overflow-hidden",
                "transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[transform,opacity]",

                // 💻 Desktop layout: Relative flex sibling that pushes the workspace!
                "md:relative md:inset-auto md:z-auto md:shrink-0 md:h-full md:max-h-none md:max-w-none md:shadow-lg md:border-card/80",
                "md:transition-[width,opacity] md:duration-300 md:ease-[cubic-bezier(0.16,1,0.3,1)] md:will-change-[width,opacity]",

                // States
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
                      {tool === "remove-bg"
                        ? removalMethod.value === "magic-wand"
                          ? "Ajustes de Gotero"
                          : removalMethod.value === "sam"
                            ? "Selector de Objetos"
                            : "Ajustes de Modelo IA"
                        : tool === "crop"
                          ? activeCropTab.value === "crop"
                            ? "Ajustes de Recorte"
                            : "Ajustes de Marca de Agua"
                          : tool === "favicons"
                            ? "Ajustes de Favicons & PWA"
                            : "Ajustes de Optimización"}
                    </span>
                  </div>

                </div>

                {/* Bounded flex container without double scrollbar */}
                <div class="flex-1 min-h-0 flex flex-col overflow-hidden p-2.5 pb-3">
                  {renderInspector()}
                </div>
              </div>
            </aside>

            {/* Dims/blurs only the workspace + inspector while dragging files */}
            <DragDimOverlay />
          </div>

          {/* Bottom Row: Full-width Strip spanning under both Workspace AND Inspector */}
          {tool === "compressor" && (
            <BatchStrip
              images={uploadedImages.value}
              onFilesSelected={handleFiles}
              onDownload={downloadCurrentImage}
              isCompressing={isCompressing.value}
              canDownload={Boolean(
                hasAny &&
                (compressorSettings.value.format === "original" ||
                  currentCompressionResult.value)
              )}
            />
          )}

          {tool === "remove-bg" && (
            <BatchStrip
              images={uploadedImages.value}
              onFilesSelected={handleFiles}
              onDownload={handleDownloadCutout}
              isCompressing={isBgProcessing.value}
              canDownload={Boolean(
                hasAny &&
                selectedImageId.value &&
                (bgResults.value[selectedImageId.value] || bgRemovalEngine.hasEdits)
              )}
            />
          )}

          {tool === "crop" && (
            <BatchStrip
              images={uploadedImages.value}
              onFilesSelected={handleFiles}
              onDownload={downloadCurrentCropWatermark}
              isCompressing={isProcessingCrop.value}
              canDownload={Boolean(hasAny && selectedImageId.value)}
            />
          )}

          {tool === "favicons" && (
            <BatchStrip
              images={uploadedImages.value}
              onFilesSelected={handleFiles}
              onDownload={handleDownloadFaviconsZip}
              isCompressing={isGeneratingFavicons.value}
              canDownload={Boolean(hasAny && selectedImageId.value)}
              downloadTitle="Descargar ZIP"
              downloadIcon={FolderDownIcon}
            />
          )}

          {tool === "batch" && (
            <BatchBottomBar onFilesSelected={handleFiles} />
          )}
        </div>
      </div>
    </div>
  );
}
