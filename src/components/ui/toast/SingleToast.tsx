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
    defaultTitle: "Operación Exitosa",
    defaultBadge: "ONLINE",
    borderColor: "border-primary/30 hover:border-primary/50",
    glowShadow: "shadow-[0_0_30px_var(--color-primary-glow)]",
    iconBg: "bg-primary/15",
    iconBorder: "border-primary/25",
    iconColor: "text-primary",
    badgeClass: "text-primary bg-primary/15 border-primary/30",
    progressGradient: "bg-primary shadow-[0_0_10px_var(--color-primary)]",
  },
  loading: {
    icon: Loader2,
    defaultTitle: "Procesando",
    defaultBadge: "PROCESANDO",
    borderColor: "border-loading/30 hover:border-loading/50",
    glowShadow: "shadow-[0_0_30px_var(--color-loading-glow)]",
    iconBg: "bg-loading/15",
    iconBorder: "border-loading/25",
    iconColor: "text-loading",
    badgeClass: "text-loading bg-loading/15 border-loading/30",
    progressGradient: "bg-loading shadow-[0_0_10px_var(--color-loading)]",
  },
  warning: {
    icon: FlagIcon,
    defaultTitle: "Advertencia",
    defaultBadge: "ALERTA",
    borderColor: "border-warning/30 hover:border-warning/50",
    glowShadow: "shadow-[0_0_30px_var(--color-warning-glow)]",
    iconBg: "bg-warning/15",
    iconBorder: "border-warning/25",
    iconColor: "text-warning",
    badgeClass: "text-warning bg-warning/15 border-warning/30",
    progressGradient: "bg-warning shadow-[0_0_10px_var(--color-warning)]",
  },
  info: {
    icon: SparklesIcon,
    defaultTitle: "Información",
    defaultBadge: "INFO",
    borderColor: "border-info/30 hover:border-info/50",
    glowShadow: "shadow-[0_0_30px_var(--color-info-glow)]",
    iconBg: "bg-info/15",
    iconBorder: "border-info/25",
    iconColor: "text-info",
    badgeClass: "text-info bg-info/15 border-info/30",
    progressGradient: "bg-info shadow-[0_0_10px_var(--color-info)]",
  },
  error: {
    icon: BanIcon,
    defaultTitle: "Error en el Sistema",
    defaultBadge: "ERROR",
    borderColor: "border-destructive/30 hover:border-destructive/50",
    glowShadow: "shadow-[0_0_30px_var(--color-destructive-glow)]",
    iconBg: "bg-destructive/15",
    iconBorder: "border-destructive/25",
    iconColor: "text-destructive",
    badgeClass: "text-destructive bg-destructive/15 border-destructive/30",
    progressGradient: "bg-destructive shadow-[0_0_10px_var(--color-destructive)]",
  },
};

export function SingleToast({ item }: { item: ToastItem }) {
  const config = VARIANTS[item.variant];
  const IconComponent = config.icon;
  const duration = item.duration ?? 2000;

  return (
    <div
      class={cn(
        "relative w-full max-w-md overflow-hidden rounded-lg border backdrop-blur-2xl bg-obsidian/95 p-3 transition-all duration-300 animate-fade-up shadow-xl",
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
