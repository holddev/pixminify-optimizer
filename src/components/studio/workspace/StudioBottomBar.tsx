import { computed } from "@preact/signals";
import { activeTool } from "../../../lib/stores/index";
import { BatchStrip } from "./BatchStrip";
import { BatchBottomBar } from "./batch/BatchBottomBar";

interface StudioBottomBarProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

// Only switches between true/false when entering or leaving "batch" mode so
// BatchStrip stays mounted and un-rerendered across single-image tools.
const isBatchTool = computed(() => activeTool.value === "batch");

export function StudioBottomBar({ onFilesSelected }: StudioBottomBarProps) {
  if (isBatchTool.value) {
    return <BatchBottomBar onFilesSelected={onFilesSelected} />;
  }
  return <BatchStrip onFilesSelected={onFilesSelected} />;
}
