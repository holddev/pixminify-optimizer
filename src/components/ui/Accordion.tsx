import { useState } from "preact/hooks";
import { ChevronDownIcon, type LucideIcon } from "lucide-preact";
import { cn } from "../../lib/utils";
import type { ComponentChildren } from "preact";

interface AccordionProps {
  title: string;
  defaultOpen?: boolean;
  children: ComponentChildren;
  class?: string;
  icon?: LucideIcon
}

export function Accordion({
  title,
  defaultOpen = false,
  children,
  class: className,
  icon: Icon
}: AccordionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div class={cn("bg-transparent border-0 overflow-hidden transition-all", className)}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        class="w-full flex items-center justify-between py-2.5 text-left cursor-pointer select-none group"
      >
        <div class="flex items-center gap-2">
          {Icon && (
            <Icon class={cn(
              "size-3.5 transition-colors",
              isOpen ? "text-emerald-400" : "text-slate-500 group-hover:text-slate-300"
            )} />
          )}
          <span class="text-xs font-mono font-medium text-slate-300 group-hover:text-white transition-colors">
            {title}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <ChevronDownIcon
            class={cn(
              "size-3.5 text-slate-500 transition-transform duration-200 group-hover:text-slate-300",
              isOpen && "rotate-180 text-emerald-400"
            )}
          />
        </div>
      </button>

      {isOpen && (
        <div class="p-3.5 rounded-xl bg-white/3 space-y-3.5 transition-all">
          {children}
        </div>
      )}
    </div>
  );
}
