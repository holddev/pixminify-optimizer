import type { ComponentChildren, JSX } from "preact";
import { cn } from "../../lib/utils";

export type ButtonVariant = "solid" | "outline" | "ghost" | "soft" | "fill";

export type ButtonColor =
  | "primary"
  | "destructive"
  | "warning"
  | "info"
  | "editorial"
  | "neutral";

export type ButtonFillDirection =
  | "up"
  | "down"
  | "left"
  | "right"
  | "center"
  | "diagonal";

export type ButtonShape = "rounded" | "pill" | "square";

const BUTTON_STYLES: Record<
  Exclude<ButtonVariant, "fill">,
  Record<ButtonColor, string>
> = {
  solid: {
    primary:
      "bg-primary text-on-primary font-bold shadow-[0_0_18px_rgba(61,187,154,0.35)] hover:bg-primary-hover hover:shadow-[0_0_26px_rgba(61,187,154,0.5)] active:bg-primary-hover",
    destructive:
      "bg-destructive text-on-destructive font-bold shadow-[0_0_18px_rgba(199,92,92,0.3)] hover:bg-destructive-hover active:opacity-90",
    warning:
      "bg-warning text-on-warning font-bold shadow-[0_0_18px_rgba(201,169,97,0.3)] hover:bg-warning-hover active:opacity-90",
    info:
      "bg-info text-on-info font-bold shadow-[0_0_18px_rgba(91,146,184,0.3)] hover:bg-info-hover active:opacity-90",
    editorial:
      "bg-editorial text-on-editorial font-bold shadow-md hover:bg-white active:bg-editorial/90",
    neutral:
      "bg-card border border-white/10 text-editorial hover:border-primary/40 hover:text-primary active:scale-95",
  },
  outline: {
    primary:
      "bg-transparent border border-primary/40 text-primary hover:bg-primary/10 hover:border-primary active:bg-primary/20",
    destructive:
      "bg-transparent border border-destructive/40 text-destructive hover:bg-destructive/10 hover:border-destructive active:bg-destructive/20",
    warning:
      "bg-transparent border border-warning/40 text-warning hover:bg-warning/10 hover:border-warning active:bg-warning/20",
    info:
      "bg-transparent border border-info/40 text-info hover:bg-info/10 hover:border-info active:bg-info/20",
    editorial:
      "bg-transparent border border-white/20 text-editorial hover:bg-white/5 hover:border-editorial active:bg-white/10",
    neutral:
      "bg-transparent border border-white/10 text-editorial/70 hover:text-editorial hover:border-white/25 active:bg-white/5",
  },
  ghost: {
    primary:
      "bg-transparent text-primary hover:bg-primary/10 active:bg-primary/20",
    destructive:
      "bg-transparent text-destructive hover:bg-destructive/10 active:bg-destructive/20",
    warning:
      "bg-transparent text-warning hover:bg-warning/10 active:bg-warning/20",
    info:
      "bg-transparent text-info hover:bg-info/10 active:bg-info/20",
    editorial:
      "bg-transparent text-editorial/80 hover:text-editorial hover:bg-white/5 active:bg-white/10",
    neutral:
      "bg-transparent text-editorial/70 hover:text-editorial hover:bg-white/5 active:bg-white/10",
  },
  soft: {
    primary:
      "bg-primary/15 text-primary border border-primary/20 hover:bg-primary/25 hover:border-primary/40",
    destructive:
      "bg-destructive/15 text-destructive border border-destructive/20 hover:bg-destructive/25 hover:border-destructive/40",
    warning:
      "bg-warning/15 text-warning border border-warning/20 hover:bg-warning/25 hover:border-warning/40",
    info:
      "bg-info/15 text-info border border-info/20 hover:bg-info/25 hover:border-info/40",
    editorial:
      "bg-white/5 text-editorial border border-white/10 hover:bg-white/10 hover:border-white/20",
    neutral:
      "bg-white/[0.04] text-editorial/80 border border-white/5 hover:bg-white/[0.08]",
  },
};

const SHAPES: Record<ButtonShape, string> = {
  rounded: "rounded-lg",
  pill: "rounded-full",
  square: "rounded-none",
};

export interface ButtonProps {
  /**
   * Tipo de variante de botón
   * @default "solid"
   */
  variant?: ButtonVariant;
  /**
   * Paleta cromática
   * @default "primary"
   */
  color?: ButtonColor;
  /**
   * Dirección de deslizamiento para la variante "fill"
   * @default "up"
   */
  fillDirection?: ButtonFillDirection;
  /**
   * Geometría del borde (rounded-lg, rounded-full, rounded-none)
   * @default "rounded"
   */
  shape?: ButtonShape;
  /**
   * Si se define, renderiza una etiqueta <a>
   */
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
  [key: string]: any;
}

export function Button({
  variant = "solid",
  color = "primary",
  fillDirection = "up",
  shape = "rounded",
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
  const shapeClass = SHAPES[shape] || SHAPES.rounded;

  let variantClass = "";
  if (variant === "fill") {
    variantClass = cn(
      "btn-fill border bg-transparent font-medium",
      `dir-${fillDirection}`,
      `color-${color}`
    );
  } else {
    variantClass = BUTTON_STYLES[variant]?.[color] || BUTTON_STYLES.solid.primary;
  }

  // Padding por defecto px-3 py-1.5, sin h ni w fijos
  const baseClasses = cn(
    "inline-flex items-center justify-center gap-2 select-none cursor-pointer transition-all duration-200 ease-out font-display text-xs px-3 py-1.5 active:scale-95 disabled:opacity-50 disabled:pointer-events-none disabled:transform-none outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
    shapeClass,
    variantClass,
    className,
    classProp
  );

  const renderedContent =
    variant === "fill" ? (
      <>
        <span class="fill-layer" aria-hidden="true" />
        <span class="fill-content">{children}</span>
      </>
    ) : (
      children
    );

  if (href) {
    return (
      <a
        href={href}
        id={id}
        title={title}
        target={target}
        rel={rel}
        class={baseClasses}
        onClick={onClick}
        {...rest}
      >
        {renderedContent}
      </a>
    );
  }

  return (
    <button
      type={type}
      id={id}
      title={title}
      disabled={disabled}
      class={baseClasses}
      onClick={onClick}
      {...rest}
    >
      {renderedContent}
    </button>
  );
}

export default Button;