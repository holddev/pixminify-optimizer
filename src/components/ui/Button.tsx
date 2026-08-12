import { cn } from "../../lib/utils";
import type { ComponentChildren } from "preact";

export interface ButtonProps {
  href?: string;
  variant?: "primary" | "outline";
  size?: "sm" | "md" | "lg";
  class?: string;
  className?: string;
  onClick?: (e: MouseEvent) => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  children?: ComponentChildren;
  [key: string]: any;
}

export const sizeClasses: Record<string, string> = {
  sm: "px-4 py-2 text-sm",
  md: "px-6 py-3 text-base",
  lg: "px-8 py-4 text-lg",
};

export const baseClasses =
  "relative inline-flex items-center justify-center gap-2 font-display font-semibold rounded-xl transition-all duration-300 cursor-pointer select-none";

export const variantClasses: Record<string, string> = {
  primary:
    "bg-gradient-to-r from-emerald-main to-mint-neon text-obsidian hover:shadow-[0_0_30px_rgba(16,185,129,0.4)] hover:scale-[1.03] active:scale-[0.98]",
  outline:
    "border border-glass-border text-emerald-main hover:border-emerald-main hover:bg-emerald-main/10 hover:shadow-[0_0_20px_rgba(16,185,129,0.15)] active:scale-[0.98]",
};

export function Button({
  href,
  variant = "primary",
  size = "md",
  class: classNameProp,
  className,
  onClick,
  type = "button",
  disabled,
  children,
  ...props
}: ButtonProps) {
  const combinedClasses = cn(
    baseClasses,
    sizeClasses[size],
    variantClasses[variant],
    classNameProp,
    className
  );

  if (href) {
    return (
      <a href={href} class={combinedClasses} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      class={combinedClasses}
      {...props}
    >
      {children}
    </button>
  );
}

export default Button;
