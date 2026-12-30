import { CodeIcon } from "lucide-preact";
import {
  activeCodeFramework,
  setActiveCodeFramework,
  faviconManifest,
  type CodeSnippetFramework,
} from "../../../../lib/stores/faviconStore";
import { CodeBlock } from "../../../ui/CodeBlock";
import { cn } from "../../../../lib/utils";

const FRAMEWORKS: { id: CodeSnippetFramework; label: string; filename: string; lang: "html" | "ts" }[] = [
  { id: "html", label: "HTML / Vite", filename: "index.html", lang: "html" },
  { id: "astro", label: "Astro", filename: "Layout.astro", lang: "html" },
  { id: "next", label: "Next.js", filename: "app/layout.tsx", lang: "ts" },
];

function buildSnippet(framework: CodeSnippetFramework, themeColor: string): string {
  if (framework === "next") {
    return `import type { Metadata, Viewport } from "next";

export const viewport: Viewport = {
  themeColor: "${themeColor}",
};

export const metadata: Metadata = {
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};`;
  }

  return `<!-- Favicons Estándar y PWA -->
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />

<!-- Apple Touch Icon (iOS) -->
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />

<!-- Web App Manifest (PWA) -->
<link rel="manifest" href="/site.webmanifest" />
<meta name="theme-color" content="${themeColor}" />`;
}

export function CodeSnippetCard() {
  const manifest = faviconManifest.value;
  const framework = activeCodeFramework.value;
  const themeColor = manifest.themeColor || "#3dbb9a";

  const activeMeta =
    FRAMEWORKS.find((f) => f.id === framework) || FRAMEWORKS[0];
  const snippet = buildSnippet(activeMeta.id, themeColor);

  return (
    <div class="p-4 rounded-lg bg-card border border-white/10 flex flex-col justify-between gap-3 shadow-lg">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 text-editorial/90">
          <CodeIcon class="size-3.5" />
          <span class="text-xs font-mono font-bold uppercase tracking-wider">
            Integración en Código
          </span>
        </div>

        {/* Framework Switcher */}
        <div class="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-obsidian/70 border border-white/8">
          {FRAMEWORKS.map((fw) => {
            const isActive = activeMeta.id === fw.id;
            return (
              <button
                key={fw.id}
                type="button"
                onClick={() => setActiveCodeFramework(fw.id)}
                class={cn(
                  "px-2 py-0.5 rounded text-[10px] font-mono font-medium transition-colors cursor-pointer",
                  isActive
                    ? "bg-primary text-on-primary font-bold"
                    : "text-editorial/65 hover:text-editorial"
                )}
              >
                {fw.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Syntax Highlighted Code Viewer */}
      <div class="flex-1 min-h-[160px] flex flex-col justify-stretch">
        <CodeBlock
          code={snippet}
          language={activeMeta.lang}
          filename={activeMeta.filename}
          showLineNumbers={true}
          class="flex-1"
        />
      </div>

      <div class="flex items-center justify-between text-[9px] font-mono text-editorial/50 pt-1 border-t border-white/5">
        <span>
          {activeMeta.id === "next"
            ? "Exporta metadata y viewport en tu layout raíz"
            : "Pega estas etiquetas dentro del <head> de tu proyecto"}
        </span>
        <span class="text-primary/80 font-bold">1-Click Copy</span>
      </div>
    </div>
  );
}

export default CodeSnippetCard;
