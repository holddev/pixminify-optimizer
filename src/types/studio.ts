import type { LucideIcon } from "lucide-preact";
import type { OutputFormat } from "./compressor";

export type ToolId =
  | "compressor"
  | "remove-bg"
  | "batch"
  | "crop"
  | "favicons";

export interface ToolDef {
  id: ToolId;
  path: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  badge?: string;
  section: "core" | "utils";
}

export interface BatchRenameSettings {
  search: string;
  replace: string;
  caseSensitive?: boolean;
}

export interface BatchSettings {
  rename: BatchRenameSettings;
  zipFilename: string;
}

export interface BatchProgressState {
  processed: number;
  total: number;
  isProcessing: boolean;
  isComplete: boolean;
}

