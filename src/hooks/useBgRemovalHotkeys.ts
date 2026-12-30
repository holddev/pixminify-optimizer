import { useEffect } from "preact/hooks";
import {
  undo,
  redo,
  setManualTool,
  setBrushSize,
  toggleViewMode,
  setRemovalMethod,
  removalMethod,
  type ManualTool,
} from "../lib/stores/bgRemovalStore";

interface UseBgRemovalHotkeysOptions {
  imageId?: string;
  brushSize: number;
}

/**
 * Handles global keyboard shortcuts for background removal actions:
 * - Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y: Undo / Redo
 * - B: Erase brush
 * - R: Restore brush
 * - W / I: Magic Wand / Color Picker
 * - H: Hand (Pan/Zoom)
 * - [ / ]: Brush size decrease / increase
 * - Tab: Toggle View Mode (Cutout vs Split)
 */
export function useBgRemovalHotkeys({
  imageId,
  brushSize,
}: UseBgRemovalHotkeysOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore when user is actively editing text inputs
      if ((e.target as HTMLElement)?.matches("input, textarea, select")) return;

      const isCtrlOrCmd = e.ctrlKey || e.metaKey;

      if (isCtrlOrCmd && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo(imageId);
        } else {
          undo(imageId);
        }
        return;
      }

      if (isCtrlOrCmd && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo(imageId);
        return;
      }

      // Manual tools are shared by the Color and AI tabs (the AI result is a
      // refinable base); only leave the SAM tab when picking a manual tool.
      const activateManualTool = (tool: ManualTool) => {
        if (removalMethod.value === "sam") {
          setRemovalMethod("magic-wand");
        }
        setManualTool(tool);
      };

      if (e.key === "b" || e.key === "B") {
        activateManualTool("erase");
        return;
      }
      if (e.key === "r" || e.key === "R") {
        activateManualTool("restore");
        return;
      }
      if (e.key === "w" || e.key === "W" || e.key === "i" || e.key === "I") {
        activateManualTool("picker");
        return;
      }
      if (e.key === "h" || e.key === "H") {
        setManualTool("none");
        return;
      }
      if (e.key === "[") {
        setBrushSize(Math.max(5, brushSize - 5));
        return;
      }
      if (e.key === "]") {
        setBrushSize(Math.min(150, brushSize + 5));
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        toggleViewMode();
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [imageId, brushSize]);
}

export default useBgRemovalHotkeys;
