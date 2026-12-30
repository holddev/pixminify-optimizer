import type { ComponentChildren } from "preact";
import { ChevronDownIcon } from "lucide-preact";
import { cn } from "../../lib/utils";

export interface SelectOption {
  value: string | number;
  label: string;
}

interface SelectProps {
  label?: string;
  value: string | number;
  onChange: (value: string) => void;
  options?: SelectOption[];
  children?: ComponentChildren;
  variant?: "primary" | "outline";
  size?: "sm" | "md";
  class?: string;
  selectClass?: string;
}

export function Select({
  label,
  value,
  onChange,
  options,
  children,
  variant = "outline",
  size = "md",
  class: className,
  selectClass,
}: SelectProps) {
  return (
    <div class={cn("space-y-1.5 group/select", className)}>
      {label && (
        <label class="text-[10px] font-mono text-editorial/80 group-hover/select:text-editorial transition-colors block">
          {label}
        </label>
      )}
      <div class="relative">
        <select
          value={value}
          onChange={(e) => onChange((e.target as HTMLSelectElement).value)}
          class={cn(
            "w-full rounded-md font-mono text-editorial/90 focus:outline-none transition-all duration-200 cursor-pointer appearance-none",
            // Sizes
            size === "sm" && "pl-2.5 pr-7 py-1.5 text-xs",
            size === "md" && "pl-2.5 pr-8 py-2 text-xs",
            // Variants
            variant === "primary" && [
              "bg-primary/20 border border-primary/50 text-editorial/95 font-semibold shadow-[0_0_15px_rgba(61,187,154,0.18)]",
              "hover:bg-primary/30 hover:border-primary/70",
              "focus:border-primary focus:ring-2 focus:ring-primary/25",
            ],
            variant === "outline" && [
              "bg-card/40 border border-white/10 text-editorial/90",
              "hover:border-white/20 hover:bg-card/60",
              "focus:border-primary/50 focus:ring-1 focus:ring-primary/20",
            ],
            selectClass
          )}
        >
          {options
            ? options.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                class="bg-[#1f201f] text-editorial font-mono py-2"
              >
                {opt.label}
              </option>
            ))
            : children}
        </select>
        <div
          class={cn(
            "pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 transition-colors",
            variant === "primary" ? "text-primary" : "text-editorial/60 group-hover/select:text-editorial"
          )}
        >
          <ChevronDownIcon class={size === "sm" ? "size-3" : "size-3.5"} />
        </div>
      </div>
    </div>
  );
}