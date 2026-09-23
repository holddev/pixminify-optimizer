import type { JSX, ComponentChildren, ComponentProps } from "preact";
import { cn } from "../../lib/utils";

export interface Props extends Omit<ComponentProps<"input">, "size" | "prefix"> {
  label?: string;
  hint?: string;
  prefix?: ComponentChildren;
  suffix?: ComponentChildren;
  error?: string;
  sizeVariant?: "xs" | "sm" | "md" | "lg";
  variant?: "default" | "glass" | "subtle";
  mono?: boolean;
  fullWidth?: boolean;
}

const sizeClasses = {
  xs: "px-2 py-1 text-[10px] rounded-md",
  sm: "px-2.5 py-1.5 text-xs rounded-lg",
  md: "px-3 py-2 text-sm rounded-xl",
  lg: "px-4 py-2.5 text-base rounded-xl",
};

const variantClasses = {
  default:
    "bg-card/40 border-white/10 text-editorial/90 placeholder:text-editorial/30 focus-within:border-primary/50 focus-within:bg-card/70 focus-within:shadow-[0_0_12px_rgba(61,187,154,0.15)]",
  glass:
    "bg-card/25 border-white/10 text-editorial/90 placeholder:text-editorial/30 focus-within:border-primary/50 focus-within:bg-card/50 focus-within:shadow-[0_0_12px_rgba(61,187,154,0.12)]",
  subtle:
    "bg-card/35 border-white/8 text-editorial/90 placeholder:text-editorial/30 focus-within:border-primary/40 focus-within:bg-card/60",
};

export function Input({
  label,
  hint,
  prefix,
  suffix,
  error,
  sizeVariant = "sm",
  variant = "default",
  mono = true,
  fullWidth = true,
  class: classNameProp,
  className,
  id,
  ...props
}: Props) {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);

  return (
    <div class={cn("flex flex-col gap-1", fullWidth ? "w-full" : "w-auto")}>
      {(label || hint) && (
        <div class="flex items-center justify-between">
          {label && (
            <label
              htmlFor={inputId}
              class="text-[10px] font-mono text-editorial/80 font-medium select-none"
            >
              {label}
            </label>
          )}
          {hint && <span class="text-[9px] font-mono text-editorial/50">{hint}</span>}
        </div>
      )}

      <div
        class={cn(
          "relative flex items-center border transition-all duration-200",
          sizeClasses[sizeVariant],
          variantClasses[variant],
          mono && "font-mono",
          props.disabled && "opacity-50 cursor-not-allowed",
          error && "border-rose-500/50 focus-within:border-rose-500",
          classNameProp,
          className
        )}
      >
        {prefix && <div class="shrink-0 mr-2 text-editorial/60 select-none">{prefix}</div>}

        <input
          id={inputId}
          class="w-full bg-transparent border-0 outline-hidden p-0 text-inherit placeholder:inherit focus:ring-0 focus:outline-hidden disabled:cursor-not-allowed"
          {...props}
        />

        {suffix && <div class="shrink-0 ml-2 text-editorial/60 select-none">{suffix}</div>}
      </div>

      {error && <span class="text-[10px] font-mono text-rose-400">{error}</span>}
    </div>
  );
}
