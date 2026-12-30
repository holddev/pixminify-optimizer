import { GlobeIcon, LockIcon } from "lucide-preact";
import { cn } from "../../../../../lib/utils";
import type { BrowserTheme } from "../../../../../lib/stores/faviconStore";

interface MobilePwaPreviewCardProps {
  iconSmall: string;
  iconBig: string;
  shortName: string;
  siteUrl: string;
  theme: BrowserTheme;
  hasBackground: boolean;
  backgroundColor: string;
  radiusPct: string;
}

const PLACEHOLDER_APPS = [
  {
    label: "Notas",
    darkBg: "bg-white/10 border-white/14",
    lightBg: "bg-white/85 border-black/8 shadow-xs",
    dot: "bg-amber-400/75",
  },
  {
    label: "Fotos",
    darkBg: "bg-white/10 border-white/14",
    lightBg: "bg-white/85 border-black/8 shadow-xs",
    dot: "bg-sky-400/75",
  },
  {
    label: "Ajustes",
    darkBg: "bg-white/10 border-white/14",
    lightBg: "bg-white/85 border-black/8 shadow-xs",
    dot: "bg-slate-400/75",
  },
];

/**
 * Compact mobile PWA home-screen + mobile browser bar preview.
 * Lets users judge icon weight, safe-zone padding, and rounded mask live.
 */
export function MobilePwaPreviewCard({
  iconSmall,
  iconBig,
  shortName,
  siteUrl,
  theme,
  hasBackground,
  backgroundColor,
  radiusPct,
}: MobilePwaPreviewCardProps) {
  const isDark = theme === "dark";
  const cleanHost = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <div class="flex flex-col gap-1.5 flex-1">
      <div class="flex items-center justify-between px-0.5">
        <span class="text-[10px] font-mono font-semibold uppercase tracking-wider text-editorial/90">
          Móvil & PWA
        </span>
        <span class="text-[9px] font-mono text-editorial/60">
          iOS 180 · Android 192
        </span>
      </div>

      <div
        class={cn(
          "flex-1 rounded-xl border overflow-hidden flex flex-col justify-between transition-colors duration-200 font-sans",
          isDark
            ? "bg-linear-to-b from-[#232938] via-[#1a202c] to-[#131722] border-white/18 text-[#f1f3f4] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.06)]"
            : "bg-linear-to-b from-[#f7f9fc] via-[#eaEFF6] to-[#dde6f2] border-black/15 text-[#202124] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45),0_0_0_1px_rgba(0,0,0,0.06)]"
        )}
      >
        {/* Minimal Status Bar */}
        <div
          class={cn(
            "px-4 pt-2.5 pb-1 flex items-center justify-between text-[10px] font-mono font-semibold",
            isDark ? "text-white/75" : "text-slate-700"
          )}
        >
          <span>9:41</span>
          <div class="w-12 h-3 rounded-full bg-[#0a0c10]" aria-hidden="true" />
          <span>5G</span>
        </div>

        {/* Home Screen App Grid (Your PWA icon next to neutral reference tiles) */}
        <div class="px-4 py-4 flex-1 flex flex-col justify-center">
          <div class="grid grid-cols-4 gap-2.5 items-start">
            {/* Active User PWA Icon */}
            <div class="flex flex-col items-center gap-1.5 min-w-0">
              <div
                class={cn(
                  "size-12 sm:size-13 flex items-center justify-center overflow-hidden shadow-lg ring-1 transition-all duration-150",
                  isDark ? "ring-white/25" : "ring-black/12"
                )}
                style={{
                  backgroundColor: hasBackground ? backgroundColor : "transparent",
                  borderRadius: radiusPct,
                }}
              >
                {iconBig ? (
                  <img
                    src={iconBig}
                    alt="Icono PWA"
                    class="size-full object-contain"
                  />
                ) : (
                  <GlobeIcon class="size-5 text-primary" />
                )}
              </div>
              <span
                class={cn(
                  "text-[10px] font-semibold truncate w-full text-center leading-tight",
                  isDark ? "text-white" : "text-slate-900"
                )}
              >
                {shortName}
              </span>
            </div>

            {/* Subtle Neutral App Placeholders for Scale Reference */}
            {PLACEHOLDER_APPS.map((app) => (
              <div
                key={app.label}
                class="flex flex-col items-center gap-1.5 min-w-0"
                aria-hidden="true"
              >
                <div
                  class={cn(
                    "size-12 sm:size-13 rounded-[22%] border flex items-center justify-center",
                    isDark ? app.darkBg : app.lightBg
                  )}
                >
                  <span class={cn("size-3.5 rounded-full", app.dot)} />
                </div>
                <span
                  class={cn(
                    "text-[10px] truncate w-full text-center leading-tight",
                    isDark ? "text-white/60" : "text-slate-600"
                  )}
                >
                  {app.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Mobile Browser Bottom Pill (shows small favicon in mobile tab bar) */}
        <div class="px-3 pb-3 pt-1">
          <div
            class={cn(
              "px-2.5 py-1.5 rounded-full border flex items-center gap-2 text-[10px] font-mono",
              isDark
                ? "bg-[#252a36] border-white/14 text-[#e8eaed]"
                : "bg-white border-black/12 text-[#202124] shadow-xs"
            )}
          >
            {iconSmall ? (
              <img
                src={iconSmall}
                alt=""
                class="size-4 shrink-0 object-contain"
                style={{ borderRadius: radiusPct }}
              />
            ) : (
              <GlobeIcon class="size-3.5 text-primary shrink-0" />
            )}
            <LockIcon
              class={cn(
                "size-2.5 shrink-0",
                isDark ? "text-primary" : "text-primary-dark"
              )}
            />
            <span class="truncate flex-1">{cleanHost}</span>
            <span
              class={cn(
                "size-4 rounded border text-[9px] flex items-center justify-center font-bold shrink-0",
                isDark ? "border-white/30 text-white/80" : "border-black/25 text-slate-700"
              )}
            >
              1
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
