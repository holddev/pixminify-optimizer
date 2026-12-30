import { GlobeIcon, LockIcon, PlusIcon, StarIcon, XIcon } from "lucide-preact";
import { cn } from "../../../../../lib/utils";
import type { BrowserTheme } from "../../../../../lib/stores/faviconStore";

interface BrowserPreviewCardProps {
  iconSrc: string;
  title: string;
  shortName: string;
  siteUrl: string;
  theme: BrowserTheme;
  radiusPct: string;
}

/**
 * Compact desktop browser chrome focused purely on real favicon touchpoints:
 * active tab (16px), bookmarks bar (14px), and address bar context.
 */
export function BrowserPreviewCard({
  iconSrc,
  title,
  shortName,
  siteUrl,
  theme,
  radiusPct,
}: BrowserPreviewCardProps) {
  const isDark = theme === "dark";
  const cleanHost = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <div class="flex flex-col gap-1.5">
      <div class="flex items-center justify-between px-0.5">
        <span class="text-[10px] font-mono font-semibold uppercase tracking-wider text-editorial/90">
          Navegador PC
        </span>
        <span class="text-[9px] font-mono text-editorial/60">
          Pestaña 16×16 · Marcadores
        </span>
      </div>

      <div
        class={cn(
          "rounded-xl border overflow-hidden transition-colors duration-200 font-sans",
          isDark
            ? "bg-[#2b2e34] border-white/18 text-[#e8eaed] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.06)]"
            : "bg-white border-black/15 text-[#202124] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45),0_0_0_1px_rgba(0,0,0,0.06)]"
        )}
      >
        {/* Tab Bar */}
        <div
          class={cn(
            "px-3 pt-2 flex items-center gap-1.5 border-b select-none",
            isDark
              ? "bg-[#1c1e22] border-white/8"
              : "bg-[#dee1e6] border-black/10"
          )}
        >
          <div class="flex items-center gap-1.5 mr-2 shrink-0 pb-1.5">
            <span class="size-2.5 rounded-full bg-[#ff5f56]" />
            <span class="size-2.5 rounded-full bg-[#ffbd2e]" />
            <span class="size-2.5 rounded-full bg-[#27c93f]" />
          </div>

          {/* Active Tab */}
          <div
            class={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-t-lg max-w-[220px] border-t border-x relative top-px",
              isDark
                ? "bg-[#2b2e34] border-white/12 text-[#f1f3f4]"
                : "bg-white border-black/10 text-[#202124]"
            )}
          >
            {iconSrc ? (
              <img
                src={iconSrc}
                alt=""
                class="size-4 shrink-0 object-contain"
                style={{ borderRadius: radiusPct }}
              />
            ) : (
              <GlobeIcon class="size-4 shrink-0 text-primary" />
            )}
            <span class="truncate text-[11px] font-semibold leading-none">
              {title}
            </span>
            <XIcon class="size-3 opacity-55 ml-auto shrink-0" />
          </div>

          {/* Inactive Tab */}
          <div
            class={cn(
              "hidden sm:flex items-center gap-1.5 px-2.5 py-1 pb-1.5 text-[10px] truncate max-w-[110px]",
              isDark ? "text-[#9aa0a6]" : "text-[#5f6368]"
            )}
          >
            <span class="size-3 rounded-full bg-current/30 shrink-0" />
            <span class="truncate">Docs</span>
          </div>

          <PlusIcon
            class={cn(
              "size-3.5 ml-0.5 mb-1.5 shrink-0",
              isDark ? "text-[#9aa0a6]" : "text-[#5f6368]"
            )}
          />
        </div>

        {/* Address Bar */}
        <div
          class={cn(
            "px-3 py-1.5 flex items-center gap-2 border-b",
            isDark
              ? "bg-[#2b2e34] border-white/8"
              : "bg-white border-[#e8eaed]"
          )}
        >
          <div
            class={cn(
              "flex-1 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono min-w-0",
              isDark
                ? "bg-[#1c1e22] text-[#e8eaed] border border-white/10"
                : "bg-[#f1f3f4] text-[#202124] border border-black/6"
            )}
          >
            <LockIcon
              class={cn(
                "size-2.5 shrink-0",
                isDark ? "text-primary" : "text-primary-dark"
              )}
            />
            <span class="truncate">{cleanHost}</span>
          </div>
          <StarIcon class="size-3.5 text-amber-400 fill-amber-400 shrink-0" />
        </div>

        {/* Bookmarks Bar */}
        <div
          class={cn(
            "px-3 py-1.5 flex items-center gap-3 text-[10px] overflow-x-auto no-scrollbar-mobile",
            isDark
              ? "bg-[#24272c] text-[#bdc1c6]"
              : "bg-[#f8f9fa] text-[#3c4043]"
          )}
        >
          <div class="flex items-center gap-1.5 font-medium shrink-0">
            {iconSrc ? (
              <img
                src={iconSrc}
                alt=""
                class="size-3.5 shrink-0 object-contain"
                style={{ borderRadius: radiusPct }}
              />
            ) : (
              <GlobeIcon class="size-3.5 text-primary" />
            )}
            <span
              class={cn(
                "truncate max-w-[120px]",
                isDark ? "text-[#f1f3f4]" : "text-[#202124]"
              )}
            >
              {shortName}
            </span>
          </div>

          <div class="flex items-center gap-1.5 opacity-60 shrink-0">
            <span class="size-3 rounded-xs bg-current/30" />
            <span>GitHub</span>
          </div>
          <div class="flex items-center gap-1.5 opacity-60 shrink-0">
            <span class="size-3 rounded-xs bg-current/30" />
            <span>Figma</span>
          </div>
        </div>
      </div>
    </div>
  );
}
