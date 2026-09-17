import type { ComponentChildren, JSX } from "preact";

export type ButtonVariant =
  | "primary"
  | "glass"
  | "liquidglass"
  | "editorial"
  | "obsidian"
  | "outline"
  | "ghost";

export type ButtonShape = "full" | "md";
export type ButtonSize = "sm" | "md" | "lg" | "icon";
export type IconPosition = "left" | "right";

export interface ButtonProps {
  variant?: ButtonVariant;
  shape?: ButtonShape;
  size?: ButtonSize;
  icon?: any;
  iconPosition?: IconPosition;
  iconOnly?: boolean;
  iconClass?: string;
  href?: string;
  onClick?: (e: JSX.TargetedMouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void;
  className?: string;
  class?: string;
  title?: string;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  id?: string;
  target?: string;
  rel?: string;
  children?: ComponentChildren;
}

export function Button({
  variant = "primary",
  shape = "full",
  size = "md",
  icon,
  iconPosition = "left",
  iconOnly = false,
  iconClass = "",
  href,
  onClick,
  className,
  class: classProp,
  title,
  disabled = false,
  type = "button",
  id,
  target,
  rel,
  children,
  ...rest
}: ButtonProps) {
  const isGlass = variant === "glass" || variant === "liquidglass";
  const isIconButton = size === "icon" || iconOnly || (!children && Boolean(icon));
  const isRight = iconPosition === "right";
  const extraClasses = className || classProp || "";

  // Formas geométricas
  const shapeCls = shape === "full" ? "rounded-full" : "rounded-xl";

  // Dimensiones del botón
  const sizeMap = {
    sm: {
      btn: "h-9",
      iconBox: "w-9 h-9",
      iconDefault: "size-4",
      expandIdle: "w-9",
      textLeft: "pl-3 pr-4",
      textRight: "pl-4 pr-3",
      textSize: "text-xs",
    },
    md: {
      btn: "h-11",
      iconBox: "w-11 h-11",
      iconDefault: "size-4.5",
      expandIdle: "w-11",
      textLeft: "pl-3.5 pr-5",
      textRight: "pl-5 pr-3.5",
      textSize: "text-sm",
    },
    lg: {
      btn: "h-13",
      iconBox: "w-13 h-13",
      iconDefault: "size-5",
      expandIdle: "w-13",
      textLeft: "pl-4 pr-6",
      textRight: "pl-6 pr-4",
      textSize: "text-base",
    },
    icon: {
      btn: "w-9 h-9",
      iconBox: "w-9 h-9",
      iconDefault: "size-4",
      expandIdle: "w-11",
      textLeft: "",
      textRight: "",
      textSize: "text-sm",
    },
  };

  const currentSize = isIconButton ? sizeMap.icon : sizeMap[size as "sm" | "md" | "lg"] || sizeMap.md;

  // Renderizar icono dinámicamente (admite componente o JSX Node)
  const renderIcon = (sizeFallback: string) => {
    if (!icon) return null;
    if (typeof icon === "function") {
      const IconComponent = icon;
      return <IconComponent class={`${sizeFallback} ${iconClass}`.trim()} />;
    }
    return icon;
  };

  // ═══════════════════════════════════════════════════════════════
  // 1. MODO: BOTÓN SOLO ÍCONO (ej: .liquid-glass-btn-icon)
  // Al hacer hover, sube hacia arriba (-translate-y-0.5) con glow y realce
  // ═══════════════════════════════════════════════════════════════
  if (isIconButton) {
    const iconVariantStyles = {
      primary:
        "bg-primary text-obsidian border border-primary/50 shadow-[0_0_20px_var(--color-primary-glow)] hover:bg-primary-hover hover:-translate-y-0.5 hover:shadow-[0_0_30px_var(--color-primary-glow)]",
      glass:
        "bg-editorial/[0.07] border border-editorial/15 text-editorial shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22)] backdrop-blur-xl hover:bg-editorial/[0.15] hover:border-editorial/30 hover:text-primary hover:-translate-y-0.5 hover:shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.35),0_8px_24px_rgba(0,0,0,0.3)]",
      liquidglass:
        "bg-editorial/[0.07] border border-editorial/15 text-editorial shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22)] backdrop-blur-xl hover:bg-editorial/[0.15] hover:border-editorial/30 hover:text-primary hover:-translate-y-0.5 hover:shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.35),0_8px_24px_rgba(0,0,0,0.3)]",
      editorial:
        "bg-editorial text-obsidian border border-black/10 shadow-md hover:-translate-y-0.5 hover:bg-editorial hover:shadow-lg",
      obsidian:
        "bg-obsidian border border-editorial/15 text-text-muted hover:text-primary hover:-translate-y-0.5 hover:border-primary/50 hover:bg-editorial/[0.06]",
      outline:
        "bg-transparent border border-editorial/20 text-editorial hover:-translate-y-0.5 hover:border-primary hover:text-primary hover:bg-editorial/[0.05]",
      ghost:
        "bg-transparent text-text-muted hover:-translate-y-0.5 hover:text-editorial hover:bg-editorial/[0.08]",
    };

    const iconStyle = isGlass ? iconVariantStyles.glass : iconVariantStyles[variant] || iconVariantStyles.primary;

    const commonClasses = `inline-flex items-center justify-center select-none cursor-pointer transition-all duration-200 ease-out active:scale-95 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none disabled:transform-none ${shapeCls} ${currentSize.btn} ${iconStyle} ${extraClasses}`.trim();

    if (href) {
      return (
        <a href={href} id={id} title={title} target={target} rel={rel} class={commonClasses} onClick={onClick} {...rest}>
          {renderIcon(currentSize.iconDefault)}
          {children}
        </a>
      );
    }

    return (
      <button type={type} id={id} title={title} disabled={disabled} class={commonClasses} onClick={onClick} {...rest}>
        {renderIcon(currentSize.iconDefault)}
        {children}
      </button>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // 2. MODO: BOTÓN CON TEXTO (+ ICONO CON EFECTO DE EXPANSIÓN)
  // ═══════════════════════════════════════════════════════════════
  const variantStyles = {
    primary: {
      container:
        "bg-deep-emerald/90 border border-primary/40 text-text-emerald shadow-[0_0_20px_rgba(61,187,154,0.2)] hover:border-primary hover:shadow-[0_0_35px_var(--color-primary-glow)] hover:-translate-y-0.5",
      expand: "bg-primary shadow-[0_0_25px_var(--color-primary-glow)]",
      iconColor: "text-obsidian group-hover:text-obsidian",
      textIdle: "text-text-emerald font-bold",
      textHover: "group-hover:text-obsidian",
    },
    glass: {
      container:
        "bg-editorial/[0.07] backdrop-blur-xl border border-editorial/15 text-editorial shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22)] hover:border-primary/40 hover:shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.35),0_0_30px_var(--color-primary-glow)] hover:-translate-y-0.5",
      expand:
        "bg-primary/25 border-primary/30 group-hover:bg-primary/30 backdrop-blur-md shadow-[0_0_25px_var(--color-primary-glow)]",
      iconColor: "text-primary group-hover:text-editorial",
      textIdle: "text-editorial/95 font-semibold",
      textHover: "group-hover:text-editorial",
    },
    liquidglass: {
      container:
        "bg-editorial/[0.07] backdrop-blur-xl border border-editorial/15 text-editorial shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22)] hover:border-primary/40 hover:shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.35),0_0_30px_var(--color-primary-glow)] hover:-translate-y-0.5",
      expand:
        "bg-primary/25 border-primary/30 group-hover:bg-primary/30 backdrop-blur-md shadow-[0_0_25px_var(--color-primary-glow)]",
      iconColor: "text-primary group-hover:text-editorial",
      textIdle: "text-editorial/95 font-semibold",
      textHover: "group-hover:text-editorial",
    },
    editorial: {
      container:
        "bg-editorial text-obsidian border border-black/10 shadow-md hover:shadow-lg hover:-translate-y-0.5",
      expand: "bg-obsidian",
      iconColor: "text-primary group-hover:text-primary",
      textIdle: "text-obsidian font-bold",
      textHover: "group-hover:text-editorial",
    },
    obsidian: {
      container:
        "bg-obsidian border border-editorial/15 text-editorial shadow-xl hover:border-primary/50 hover:-translate-y-0.5",
      expand: "bg-editorial/[0.1] group-hover:bg-primary shadow-[0_0_25px_var(--color-primary-glow)]",
      iconColor: "text-primary group-hover:text-obsidian",
      textIdle: "text-editorial font-semibold",
      textHover: "group-hover:text-obsidian font-bold",
    },
    outline: {
      container:
        "bg-transparent border border-editorial/25 text-editorial hover:border-primary hover:-translate-y-0.5",
      expand: "bg-editorial/[0.12] group-hover:bg-editorial/[0.2]",
      iconColor: "text-primary group-hover:text-primary",
      textIdle: "text-editorial",
      textHover: "group-hover:text-editorial",
    },
    ghost: {
      container:
        "bg-transparent text-text-muted hover:text-editorial hover:bg-editorial/[0.08] hover:-translate-y-0.5",
      expand: "bg-editorial/[0.06]",
      iconColor: "text-primary",
      textIdle: "text-text-muted",
      textHover: "group-hover:text-editorial",
    },
  };

  const currentVariant = isGlass ? variantStyles.glass : variantStyles[variant] || variantStyles.primary;

  const commonClasses = `group relative inline-flex items-center select-none cursor-pointer overflow-hidden transition-all duration-300 font-display font-medium active:scale-95 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none disabled:transform-none ${shapeCls} ${currentSize.btn} ${currentVariant.container} ${extraClasses}`.trim();

  const content = (
    <>
      {/* Capa expansiva de fondo */}
      <span
        class={`absolute inset-y-0 h-full pointer-events-none transition-all duration-400 ease-[cubic-bezier(0.23,1,0.32,1)] z-0 ${isRight ? "right-0" : "left-0"
          } ${shapeCls} ${currentVariant.expand} ${icon ? currentSize.expandIdle : "w-0 opacity-0"} group-hover:w-full group-hover:opacity-100`}
        aria-hidden="true"
      />

      {/* Icono a la izquierda */}
      {!isRight && icon && (
        <span
          class={`relative z-10 flex items-center justify-center shrink-0 pointer-events-none transition-transform duration-300 group-hover:scale-105 ${currentSize.iconBox} ${currentVariant.iconColor}`}
        >
          {renderIcon(currentSize.iconDefault)}
        </span>
      )}

      {/* Texto */}
      <span
        class={`relative z-10 pointer-events-none transition-colors duration-300 tracking-tight leading-none whitespace-nowrap ${isRight ? currentSize.textRight : currentSize.textLeft
          } ${currentSize.textSize} ${currentVariant.textIdle} ${currentVariant.textHover}`}
      >
        {children}
      </span>

      {/* Icono a la derecha */}
      {isRight && icon && (
        <span
          class={`relative z-10 flex items-center justify-center shrink-0 ml-auto pointer-events-none transition-transform duration-300 group-hover:scale-105 ${currentSize.iconBox} ${currentVariant.iconColor}`}
        >
          {renderIcon(currentSize.iconDefault)}
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <a href={href} id={id} title={title} target={target} rel={rel} class={commonClasses} onClick={onClick} {...rest}>
        {content}
      </a>
    );
  }

  return (
    <button type={type} id={id} title={title} disabled={disabled} class={commonClasses} onClick={onClick} {...rest}>
      {content}
    </button>
  );
}

export default Button;