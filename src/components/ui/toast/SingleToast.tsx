import {
  type ToastItem,
  type ToastVariant,
  dismissToast,
} from "../../../lib/toastStore";
import {
  Loader2,
  type LucideIcon,
  CheckCheckIcon,
  FlagIcon,
  BanIcon,
  SparklesIcon,
  XIcon,
} from "lucide-preact";
import { cn } from "../../../lib/utils";
import { HexagonPattern } from "./HexagonPattern";

interface VariantConfig {
  icon: LucideIcon;
  defaultTitle: string;
  defaultBadge: string;
  borderColor: string;
  glowShadow: string;
  iconBg: string;
  iconBorder: string;
  iconColor: string;
  badgeClass: string;
  progressGradient: string;
}

export const VARIANTS: Record<ToastVariant, VariantConfig> = {
  success: {
    icon: CheckCheckIcon,
    defaultTitle: "Escudo Nanotec Activado",
    defaultBadge: "ONLINE",
    borderColor: "border-teal-cyan/30 hover:border-teal-cyan/50",
    glowShadow: "shadow-[0_0_30px_rgba(20,184,166,0.18)]",
    iconBg: "bg-teal-cyan/15",
    iconBorder: "border-teal-cyan/20",
    iconColor: "text-mint-neon",
    badgeClass: "text-mint-neon bg-teal-cyan/15 border-teal-cyan/30",
    progressGradient: "bg-teal-cyan/70 shadow-[0_0_10px_#2DD4BF]",
  },
  loading: {
    icon: Loader2,
    defaultTitle: "Cargando Módulos",
    defaultBadge: "PROCESANDO",
    borderColor: "border-cyan-500/30 hover:border-cyan-500/50",
    glowShadow: "shadow-[0_0_30px_rgba(6,182,212,0.18)]",
    iconBg: "bg-cyan-500/15",
    iconBorder: "border-cyan-500/20",
    iconColor: "text-cyan-300",
    badgeClass: "text-cyan-300 bg-cyan-500/15 border-cyan-500/30",
    progressGradient: "bg-cyan-500/70 shadow-[0_0_10px_#38BDF8]",
  },
  warning: {
    icon: FlagIcon,
    defaultTitle: "Advertencia de Rendimiento",
    defaultBadge: "ALERTA",
    borderColor: "border-amber-500/30 hover:border-amber-500/50",
    glowShadow: "shadow-[0_0_30px_rgba(245,158,11,0.18)]",
    iconBg: "bg-amber-500/15",
    iconBorder: "border-amber-500/20",
    iconColor: "text-amber-300",
    badgeClass: "text-amber-300 bg-amber-500/15 border-amber-500/30",
    progressGradient: "bg-amber-500/70 shadow-[0_0_10px_#FBBF24]",
  },
  info: {
    icon: SparklesIcon,
    defaultTitle: "Información del Sistema",
    defaultBadge: "INFO",
    borderColor: "border-emerald-500/30 hover:border-emerald-500/50",
    glowShadow: "shadow-[0_0_30px_rgba(16,185,129,0.18)]",
    iconBg: "bg-emerald-500/15",
    iconBorder: "border-emerald-500/20",
    iconColor: "text-emerald-300",
    badgeClass: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
    progressGradient: "bg-emerald-500/70 shadow-[0_0_10px_#10B981]",
  },
  error: {
    icon: BanIcon,
    defaultTitle: "Error en el Sistema",
    defaultBadge: "ERROR",
    borderColor: "border-rose-500/30 hover:border-rose-500/50",
    glowShadow: "shadow-[0_0_30px_rgba(244,63,94,0.18)]",
    iconBg: "bg-rose-500/15",
    iconBorder: "border-rose-500/20",
    iconColor: "text-rose-300",
    badgeClass: "text-rose-300 bg-rose-500/15 border-rose-500/30",
    progressGradient: "bg-rose-500/70 shadow-[0_0_10px_#FB7185]",
  },
};

export function SingleToast({ item }: { item: ToastItem }) {
  const config = VARIANTS[item.variant];
  const IconComponent = config.icon;
  const duration = item.duration ?? 2000;

  return (
    <div
      class={cn(
        "relative w-full max-w-md overflow-hidden rounded-lg border backdrop-blur-2xl bg-[#06100D]/95 p-3 transition-all duration-300 animate-fade-up shadow-xl",
        config.borderColor,
        config.glowShadow
      )}
    >
      <HexagonPattern variant={item.variant} />

      {/* Card Content */}
      <div class="relative z-50 flex items-center gap-2">
        {/* Left Icon Badge */}
        <div class="relative flex-shrink-0">
          <div
            class={cn(
              "absolute inset-0 rounded-md blur-lg opacity-60 pointer-events-none",
              config.iconBg
            )}
          />
          <div
            class={cn(
              "relative p-1.5 rounded-md border flex items-center justify-center transition-transform duration-300",
              config.iconBg,
              config.iconBorder
            )}
          >
            <IconComponent
              class={cn(
                "size-4",
                config.iconColor,
                item.variant === "loading" && "animate-spin"
              )}
            />
          </div>
        </div>

        {/* Text Title */}
        <div class="flex-1 pr-6">
          {item.title && (
            <p class="text-text-secondary text-xs sm:text-sm leading-relaxed font-normal">
              {item.title}
            </p>
          )}
        </div>

        {/* Dismiss Button */}
        <button
          type="button"
          onClick={() => dismissToast(item.id)}
          aria-label="Cerrar notificación"
          class="absolute top-0 right-0 p-1 text-text-muted hover:text-text-primary transition-colors rounded-lg cursor-pointer"
        >
          <XIcon class="size-4" />
        </button>
      </div>

      {/* Bottom Progress Bar */}
      {duration > 0 && (
        <div class="relative z-10 w-full h-1 bg-white/10 rounded-full overflow-hidden mt-1.5">
          <div
            class={cn(
              "h-full rounded-full animate-toast-progress",
              config.progressGradient
            )}
            style={{ animationDuration: `${duration}ms` }}
          />
        </div>
      )}
    </div>
  );
}
