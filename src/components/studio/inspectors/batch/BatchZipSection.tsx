import { Input } from "../../../ui/Input";

interface BatchZipSectionProps {
  zipFilename: string;
  count: number;
  onChange: (value: string) => void;
}

export function BatchZipSection({
  zipFilename,
  count,
  onChange,
}: BatchZipSectionProps) {
  return (
    <div class="glass-inspector-section space-y-2">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-mono uppercase tracking-wider text-editorial">
          Archivo ZIP de Salida
        </span>
        <span class="text-[10px] font-mono text-primary font-semibold">
          {count} {count === 1 ? "archivo" : "archivos"}
        </span>
      </div>

      <Input
        value={zipFilename}
        onInput={(e) => onChange((e.target as HTMLInputElement).value)}
        placeholder="pixminify-batch"
        suffix={".zip"}
        variant="default"
        sizeVariant="sm"
      />
    </div>
  );
}
