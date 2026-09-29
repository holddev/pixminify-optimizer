import { Input } from "../../../ui/Input";
import type { BatchRenameSettings } from "../../../../types";
import { FileTextIcon } from "lucide-preact";

interface BatchRenameSectionProps {
  settings: BatchRenameSettings;
  sampleFilename: string;
  onChange: <K extends keyof BatchRenameSettings>(key: K, value: BatchRenameSettings[K]) => void;
}

export function BatchRenameSection({
  settings,
  sampleFilename,
  onChange,
}: BatchRenameSectionProps) {
  return (
    <div class="glass-inspector-section space-y-3">
      <div class="flex items-center gap-2 px-0.5">
        <FileTextIcon class="size-3 text-primary" />
        <span class="text-[10px] font-mono font-semibold uppercase tracking-widest text-editorial">
          Nomenclatura y Renombrado
        </span>
        <div class="h-px flex-1 bg-border-subtle" />
      </div>

      <div class="grid grid-cols-2 gap-2">
        <Input
          label="Buscar"
          placeholder="ej. raw, dsc_"
          value={settings.search}
          onInput={(e) => onChange("search", (e.target as HTMLInputElement).value)}
          variant="subtle"
          sizeVariant="sm"
        />

        <Input
          label="Reemplazar por"
          placeholder="ej. optimizado, web"
          value={settings.replace}
          onInput={(e) => onChange("replace", (e.target as HTMLInputElement).value)}
          variant="subtle"
          sizeVariant="sm"
        />
      </div>

      <div class="text-[11px] font-mono text-primary font-medium truncate pt-0.5">
        {sampleFilename}
      </div>
    </div>
  );
}
