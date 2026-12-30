import type { GeneratedFaviconPreviews } from "../../../../hooks/useFaviconGenerator";
import { faviconPackageOptions } from "../../../../lib/stores/faviconStore";
import { DownloadIcon, ImagesIcon } from "lucide-preact";
import { cn } from "../../../../lib/utils";

interface IconMatrixCardProps {
  previews: GeneratedFaviconPreviews;
  onDownloadSingle: (size: number, filename: string) => void;
  onDownloadIco: () => void;
}

export function IconMatrixCard({
  previews,
  onDownloadSingle,
  onDownloadIco,
}: IconMatrixCardProps) {
  const pkgOptions = faviconPackageOptions.value;

  const items = [
    {
      id: "ico",
      tag: "ICO Multi",
      tagColor: "bg-primary/20 text-primary border-primary/30",
      filename: "favicon.ico",
      src: previews.p32 || previews.p16,
      onDownload: onDownloadIco,
    },
    {
      id: "16",
      tag: "16×16",
      tagColor: "bg-white/10 text-slate-200 border-white/10",
      filename: "favicon-16x16.png",
      src: previews.p16,
      onDownload: () => onDownloadSingle(16, "favicon-16x16.png"),
    },
    {
      id: "32",
      tag: "32×32",
      tagColor: "bg-white/10 text-slate-200 border-white/10",
      filename: "favicon-32x32.png",
      src: previews.p32,
      onDownload: () => onDownloadSingle(32, "favicon-32x32.png"),
    },
    {
      id: "48",
      tag: "48×48",
      tagColor: "bg-white/10 text-slate-200 border-white/10",
      filename: "favicon-48x48.png",
      src: previews.p48,
      onDownload: () => onDownloadSingle(48, "favicon-48x48.png"),
    },
    {
      id: "180",
      tag: "180×180",
      tagColor: "bg-amber-500/15 text-amber-300 border-amber-500/25",
      filename: "apple-touch.png",
      src: previews.p180,
      onDownload: () => onDownloadSingle(180, "apple-touch-icon.png"),
    },
    {
      id: "192",
      tag: "192×192",
      tagColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
      filename: "pwa-192.png",
      src: previews.p192,
      onDownload: () => onDownloadSingle(192, "android-chrome-192x192.png"),
    },
    {
      id: "512",
      tag: "512×512",
      tagColor: "bg-cyan-500/15 text-cyan-300 border-cyan-500/25",
      filename: "pwa-512.png",
      src: previews.p512,
      onDownload: () => onDownloadSingle(512, "android-chrome-512x512.png"),
    },
  ];

  if (pkgOptions.includeCustomSize && pkgOptions.customSize > 0) {
    items.push({
      id: "custom",
      tag: `${pkgOptions.customSize}×${pkgOptions.customSize}`,
      tagColor: "bg-purple-500/15 text-purple-300 border-purple-500/25",
      filename: `favicon-${pkgOptions.customSize}.png`,
      src: previews.pCustom,
      onDownload: () =>
        onDownloadSingle(
          pkgOptions.customSize,
          `favicon-${pkgOptions.customSize}x${pkgOptions.customSize}.png`
        ),
    });
  }

  return (
    <div class="p-4 rounded-lg bg-card border border-white/10 flex flex-col gap-3 shadow-lg">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2 text-editorial/90">
          <ImagesIcon class="size-3.5" />
          <span class="text-xs font-mono font-bold uppercase tracking-wider">
            Formatos Generados
          </span>
        </div>
        <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
          {items.length} Tamaños
        </span>
      </div>

      {/* Grid of formats */}
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-3 flex-1 items-stretch">
        {items.map((item) => (
          <div
            key={item.id}
            class="p-2.5 rounded-lg bg-card/40 border border-white/5 hover:border-white/15 transition-colors duration-150 flex flex-col justify-between gap-2 group hover:bg-card/60"
          >
            {/* Top: Size badge & Download button */}
            <div class="flex items-center justify-between gap-1">
              <span
                class={cn(
                  "text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border leading-none",
                  item.tagColor
                )}
              >
                {item.tag}
              </span>

              <button
                type="button"
                onClick={item.onDownload}
                class="size-6 rounded-md bg-white/5 hover:bg-primary hover:text-obsidian text-editorial/70 flex items-center justify-center transition-colors duration-150 cursor-pointer border border-white/5 hover:border-primary shadow-xs"
                title={`Descargar ${item.filename}`}
              >
                <DownloadIcon class="size-3" />
              </button>
            </div>

            {/* Center: Clean Icon Preview (without checkerboard) */}
            <div class="h-16 w-full flex items-center justify-center my-1">
              {item.src ? (
                <img
                  src={item.src}
                  alt={item.tag}
                  class="max-h-full max-w-full object-contain transition-transform duration-150 group-hover:scale-110 drop-shadow-sm"
                />
              ) : (
                <span class="text-[9px] font-mono text-editorial/40">...</span>
              )}
            </div>

            {/* Bottom: Filename */}
            <p
              class="text-[10px] font-mono text-editorial/60 text-center truncate w-full pt-1.5 border-t border-white/5"
              title={item.filename}
            >
              {item.filename}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default IconMatrixCard;
