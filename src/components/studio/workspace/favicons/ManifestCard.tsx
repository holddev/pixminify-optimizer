import { CodeBlock } from "../../../ui/CodeBlock";
import { FileJsonIcon } from "lucide-preact";

interface ManifestCardProps {
  manifestJson: string;
}

export function ManifestCard({ manifestJson }: ManifestCardProps) {
  return (
    <div class="p-4 rounded-lg bg-card border border-white/10 flex flex-col justify-between gap-3 shadow-lg">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2 text-editorial/90">
          <FileJsonIcon class="size-3.5" />
          <span class="text-xs font-mono font-bold uppercase tracking-wider">
            Web App Manifest (site.webmanifest)
          </span>
        </div>
      </div>

      {/* Syntax Highlighted JSON Code Viewer */}
      <div class="flex-1 min-h-[160px] flex flex-col justify-stretch">
        <CodeBlock
          code={manifestJson}
          language="json"
          filename="site.webmanifest"
          showLineNumbers={true}
          class="flex-1"
        />
      </div>

      {/* Quick 3-Step Setup Guide */}
      <div class="grid grid-cols-3 gap-2 pt-1 border-t border-white/5">
        <div class="flex items-start gap-1.5 text-[9px] font-mono text-editorial/70">
          <span class="size-3.5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold shrink-0">
            1
          </span>
          <span>
            Copia en <code class="text-primary font-bold">/public</code>
          </span>
        </div>

        <div class="flex items-start gap-1.5 text-[9px] font-mono text-editorial/70">
          <span class="size-3.5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold shrink-0">
            2
          </span>
          <span>
            Enlaza en <code class="text-primary font-bold">&lt;head&gt;</code>
          </span>
        </div>

        <div class="flex items-start gap-1.5 text-[9px] font-mono text-editorial/70">
          <span class="size-3.5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold shrink-0">
            3
          </span>
          <span>PWA instalable lista</span>
        </div>
      </div>
    </div>
  );
}

export default ManifestCard;
