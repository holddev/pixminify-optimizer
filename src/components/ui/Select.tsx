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
        <label class="text-[10px] font-mono text-slate-400 group-hover/select:text-slate-300 transition-colors block">
          {label}
        </label>
      )}
      <div class="relative">
        <select
          value={value}
          onChange={(e) => onChange((e.target as HTMLSelectElement).value)}
          class={cn(
            "w-full rounded-md font-mono text-slate-200 focus:outline-none transition-all duration-200 cursor-pointer appearance-none",
            // Sizes
            size === "sm" && "pl-2.5 pr-7 py-1.5 text-xs",
            size === "md" && "pl-2 pr-8 py-2 text-xs",
            // Variants - Mejorados
            variant === "primary" && [
              "bg-emerald-600/90",
              "border border-emerald-400/40 text-white font-medium shadow-[0_0_15px_rgba(16,185,129,0.15)]",
              "hover:bg-emerald-600 hover:border-emerald-300/60 hover:shadow-[0_0_20px_rgba(16,185,129,0.25)]",
              "focus:border-emerald-300 focus:ring-2 focus:ring-emerald-400/30",
            ],
            variant === "outline" && [
              "bg-black/40 border border-white/10",
              "hover:border-white/20 hover:bg-black/60",
              "focus:border-emerald-500/40 focus:ring-1 focus:ring-emerald-500/20",
            ],
            selectClass
          )}
        >
          {options
            ? options.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                class="bg-[#050B08] text-slate-200 font-mono py-2"
              >
                {opt.label}
              </option>
            ))
            : children}
        </select>
        <div
          class={cn(
            "pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 transition-colors",
            variant === "primary" ? "text-white/90" : "text-slate-400 group-hover/select:text-slate-200"
          )}
        >
          <ChevronDownIcon class={size === "sm" ? "size-3" : "size-3.5"} />
        </div>
      </div>
    </div>
  );
}