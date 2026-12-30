import { EyeIcon, MoonIcon, SunIcon } from "lucide-preact";
import {
  faviconSimulators,
  updateFaviconSimulators,
  faviconManifest,
  faviconAppearance,
} from "../../../../lib/stores/faviconStore";
import { BrowserPreviewCard } from "./previews/BrowserPreviewCard";
import { SerpPreviewCard } from "./previews/SerpPreviewCard";
import { MobilePwaPreviewCard } from "./previews/MobilePwaPreviewCard";

interface DeviceSimulatorCardProps {
  icon16: string;
  icon32: string;
  icon180: string;
  icon192: string;
}

/**
 * Displays all 3 real-world favicon contexts simultaneously (Desktop Browser,
 * Google SERP, and Mobile/PWA) over a checkerboard canvas with a shared
 * Dark / Light toggle so contrast issues are caught at a glance.
 */
export function DeviceSimulatorCard({
  icon16,
  icon32,
  icon180,
  icon192,
}: DeviceSimulatorCardProps) {
  const sim = faviconSimulators.value;
  const manifest = faviconManifest.value;
  const appearance = faviconAppearance.value;

  const theme = sim.browserTheme;
  const iconSmall = icon32 || icon16;
  const iconBig = icon180 || icon192 || icon32;
  const radiusPct = `${appearance.cornerRadius}%`;
  const siteName = manifest.name || "Mi Proyecto Web";
  const shortName = manifest.shortName || "Mi App";
  const pageTitle = sim.pageTitle || `${siteName} — Sitio Oficial`;

  return (
    <div class="p-4 sm:p-5 rounded-lg bg-card border border-white/10 flex flex-col gap-3.5 shadow-lg w-full">
      {/* Header: Title + Pill Light/Dark Theme Switcher */}
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 text-editorial/90">
          <EyeIcon class="size-3.5" />
          <span class="text-xs font-mono font-bold uppercase tracking-wider">
            Previsualización en Vivo
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={theme === "dark"}
          aria-label={
            theme === "dark"
              ? "Cambiar previsualización a tema claro"
              : "Cambiar previsualización a tema oscuro"
          }
          title={
            theme === "dark"
              ? "Tema oscuro (clic para claro)"
              : "Tema claro (clic para oscuro)"
          }
          onClick={() =>
            updateFaviconSimulators({
              browserTheme: theme === "dark" ? "light" : "dark",
            })
          }
          class={
            theme === "dark"
              ? "relative inline-flex items-center w-[52px] h-[28px] rounded-full p-[3px] bg-obsidian border border-editorial/20 transition-colors duration-200 cursor-pointer shrink-0 shadow-inner outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              : "relative inline-flex items-center w-[52px] h-[28px] rounded-full p-[3px] bg-primary border border-primary transition-colors duration-200 cursor-pointer shrink-0 shadow-inner outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          }
        >
          {/* Sol (visible en el lado izquierdo cuando está en modo claro) */}
          <SunIcon
            class={
              theme === "light"
                ? "absolute left-[7px] size-3.5 text-on-primary stroke-[2.2] transition-opacity duration-200 opacity-100"
                : "absolute left-[7px] size-3.5 text-on-primary stroke-[2.2] transition-opacity duration-200 opacity-0"
            }
            aria-hidden="true"
          />

          {/* Luna (visible en el lado derecho cuando está en modo oscuro) */}
          <MoonIcon
            class={
              theme === "dark"
                ? "absolute right-[7px] size-3.5 text-editorial stroke-[2.2] transition-opacity duration-200 opacity-100"
                : "absolute right-[7px] size-3.5 text-editorial stroke-[2.2] transition-opacity duration-200 opacity-0"
            }
            aria-hidden="true"
          />

          {/* Thumb circular deslizante */}
          <span
            class={
              theme === "dark"
                ? "block size-[20px] rounded-full bg-editorial shadow-sm transition-transform duration-200 ease-out translate-x-0"
                : "block size-[20px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-out translate-x-[24px]"
            }
          />
        </button>
      </div>

      {/* Unified Checkerboard Stage with All 3 Contexts Visible Side-by-Side */}
      <div class="w-full rounded-lg border border-white/10 p-3.5 sm:p-5 checkerboard-surface">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: Wide horizontal contexts (Browser Chrome + Google SERP) */}
          <div class="lg:col-span-7 flex flex-col justify-between gap-4">
            <BrowserPreviewCard
              iconSrc={iconSmall}
              title={pageTitle}
              shortName={shortName}
              siteUrl={sim.siteUrl}
              theme={theme}
              radiusPct={radiusPct}
            />
            <SerpPreviewCard
              iconSrc={iconSmall}
              siteName={siteName}
              pageTitle={pageTitle}
              siteUrl={sim.siteUrl}
              theme={theme}
              radiusPct={radiusPct}
            />
          </div>

          {/* Right: Compact Mobile & PWA Home-Screen Card */}
          <div class="lg:col-span-5 flex flex-col">
            <MobilePwaPreviewCard
              iconSmall={iconSmall}
              iconBig={iconBig}
              shortName={shortName}
              siteUrl={sim.siteUrl}
              theme={theme}
              hasBackground={appearance.hasBackground}
              backgroundColor={appearance.backgroundColor}
              radiusPct={radiusPct}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default DeviceSimulatorCard;
