import { useCallback, useEffect } from "preact/hooks";
import { Router, Switch, Route, Redirect, useLocation } from "wouter-preact";
import { addImages, hasImages } from "../../lib/stores/uploadedImagesStore";
import {
  STUDIO_BASE,
  getToolByPath,
  syncActiveTool,
} from "../../lib/stores/index";
import { toast } from "../../lib/toastStore";
import { isValidImageFile } from "../../hooks/useDropzone";
import { useGlobalDropzone } from "../../hooks/useGlobalDropzone";
import { DragDimOverlay } from "./DragDimOverlay";
import { StudioSidebar } from "./sidebar/StudioSidebar";
import { MobileMenuTab } from "./sidebar/MobileMenuTab";
import { StudioBottomBar } from "./workspace/StudioBottomBar";
import { StudioInspectorPanel } from "./inspectors/StudioInspectorPanel";
import { CompressorWorkspace } from "./workspace/CompressorWorkspace";
import { BgRemovalWorkspace } from "./workspace/BgRemovalWorkspace";
import { BatchWorkspace } from "./workspace/BatchWorkspace";
import { CropWatermarkWorkspace } from "./workspace/CropWatermarkWorkspace";
import { FaviconsWorkspace } from "./workspace/FaviconsWorkspace";
import { StudioEmptyState } from "./workspace/StudioEmptyState";

/**
 * Synchronizes the wouter URL location with `activeTool` and redirects
 * locked routes back to `/studio` when no images are loaded.
 */
function StudioRouteSync() {
  const [location, setLocation] = useLocation();
  const hasAny = hasImages.value;
  const tool = getToolByPath(location);

  useEffect(() => {
    if (!hasAny && tool !== "compressor") {
      setLocation("/", { replace: true });
      syncActiveTool("compressor");
      return;
    }
    syncActiveTool(tool);
  }, [tool, hasAny, setLocation]);

  return null;
}

/**
 * Declarative workspace router for `/studio/*`.
 * Short-circuits to `StudioEmptyState` while no images are loaded.
 */
function StudioWorkspaceRoutes() {
  if (!hasImages.value) {
    return <StudioEmptyState />;
  }

  return (
    <Switch>
      <Route path="/" component={CompressorWorkspace} />
      <Route path="/compressor" component={CompressorWorkspace} />
      <Route path="/remove-bg" component={BgRemovalWorkspace} />
      <Route path="/batch" component={BatchWorkspace} />
      <Route path="/crop" component={CropWatermarkWorkspace} />
      <Route path="/favicons" component={FaviconsWorkspace} />
      <Route>
        <Redirect to="/" replace />
      </Route>
    </Switch>
  );
}

export default function StudioView() {
  const handleFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    const validFiles = list.filter(isValidImageFile);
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

  // Drop or paste image files anywhere on the studio to upload them.
  useGlobalDropzone({ onFilesSelected: handleFiles });

  return (
    <Router base={STUDIO_BASE}>
      <StudioRouteSync />

      <div class="h-[100dvh] max-h-[100dvh] flex flex-col bg-obsidian text-text-primary overflow-hidden font-body relative">
        {/* Background atmosphere radial glow */}
        <div
          class="absolute inset-0 bg-radial-emerald pointer-events-none opacity-30 z-0"
          aria-hidden="true"
        />

        {/* Mobile Menu Tab */}
        <MobileMenuTab />

        {/* Body: Sidebar + Workspace + Inspector */}
        <div class="flex-1 flex overflow-hidden relative gap-1.5 max-w-full">
          <StudioSidebar />

          <div class="flex-1 min-w-0 flex flex-col overflow-hidden gap-1 p-1.5">
            {/* Top Row: Main Workspace + Inspector */}
            <div class="flex-1 min-h-0 flex overflow-hidden gap-1.5 relative">
              <div class="flex-1 min-w-0 overflow-hidden flex flex-col relative">
                <StudioWorkspaceRoutes />
              </div>

              <StudioInspectorPanel />

              {/* Dims/blurs only the workspace + inspector while dragging files */}
              <DragDimOverlay />
            </div>

            {/* Bottom Row: Full-width Strip spanning under both Workspace AND Inspector */}
            <StudioBottomBar onFilesSelected={handleFiles} />
          </div>
        </div>
      </div>
    </Router>
  );
}
