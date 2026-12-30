import { GlobeIcon, MoreVerticalIcon } from "lucide-preact";
import { cn } from "../../../../../lib/utils";
import type { BrowserTheme } from "../../../../../lib/stores/faviconStore";

interface SerpPreviewCardProps {
  iconSrc: string;
  siteName: string;
  pageTitle: string;
  siteUrl: string;
  theme: BrowserTheme;
  radiusPct: string;
}

/**
 * Clean Google Search result preview focusing on how the favicon reads
 * inside Google's 28px circular container in dark and light modes.
 */
export function SerpPreviewCard({
  iconSrc,
  siteName,
  pageTitle,
  siteUrl,
  theme,
  radiusPct,
}: SerpPreviewCardProps) {
  const isDark = theme === "dark";
  const cleanHost = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <div class="flex flex-col gap-1.5">
      <div class="flex items-center justify-between px-0.5">
        <span class="text-[10px] font-mono font-semibold uppercase tracking-wider text-editorial/90">
          Google SERP
        </span>
        <span class="text-[9px] font-mono text-editorial/60">
          Resultado 48×48 circular
        </span>
      </div>

      <div
        class={cn(
          "p-4 rounded-xl border space-y-2 font-sans transition-colors duration-200",
          isDark
            ? "bg-[#202124] border-white/16 text-[#e8eaed] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.06)]"
            : "bg-white border-black/15 text-[#202124] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45),0_0_0_1px_rgba(0,0,0,0.06)]"
        )}
      >
        <div class="flex items-center gap-2.5">
          <div
            class={cn(
              "size-7 rounded-full border flex items-center justify-center p-1 overflow-hidden shrink-0",
              isDark
                ? "bg-[#303134] border-white/15"
                : "bg-[#f1f3f4] border-black/12"
            )}
          >
            {iconSrc ? (
              <img
                src={iconSrc}
                alt=""
                class="size-full object-contain"
                style={{ borderRadius: radiusPct }}
              />
            ) : (
              <GlobeIcon
                class={cn(
                  "size-3.5",
                  isDark ? "text-[#9aa0a6]" : "text-[#5f6368]"
                )}
              />
            )}
          </div>

          <div class="min-w-0 flex-1">
            <p
              class={cn(
                "text-xs font-medium truncate leading-tight",
                isDark ? "text-[#f1f3f4]" : "text-[#202124]"
              )}
            >
              {siteName}
            </p>
            <p
              class={cn(
                "text-[10px] truncate leading-tight",
                isDark ? "text-[#bdc1c6]" : "text-[#4d5156]"
              )}
            >
              https://{cleanHost}
            </p>
          </div>

          <MoreVerticalIcon
            class={cn(
              "size-3.5 shrink-0",
              isDark ? "text-[#9aa0a6]" : "text-[#5f6368]"
            )}
          />
        </div>

        <h4
          class={cn(
            "text-sm font-medium leading-snug truncate",
            isDark ? "text-[#8ab4f8]" : "text-[#1a0dab]"
          )}
        >
          {pageTitle}
        </h4>

        <p
          class={cn(
            "text-[11px] leading-relaxed line-clamp-2",
            isDark ? "text-[#bdc1c6]" : "text-[#4d5156]"
          )}
        >
          Vista previa de legibilidad del icono en resultados de búsqueda y
          accesos directos en escritorio y móvil.
        </p>
      </div>
    </div>
  );
}
