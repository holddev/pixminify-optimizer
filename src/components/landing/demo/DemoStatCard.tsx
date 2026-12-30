import type { LucideIcon } from "lucide-preact";

export interface DemoStatCardProps {
  value: string;
  unit: string;
  label: string;
  icon: LucideIcon;
}

export function DemoStatCard({
  value,
  unit,
  label,
  icon: Icon,
}: DemoStatCardProps) {
  return (
    <div class="group/stat rounded-xl sm:rounded-2xl overflow-hidden bg-obsidian-lighter border border-editorial/12 flex flex-col md:flex-row items-stretch">
      <div class="flex-1 min-w-0 px-2 py-2.5 sm:px-4 sm:py-3.5 lg:py-4 flex flex-col justify-center text-center md:text-left">
        <span class="font-display font-black text-base sm:text-2xl lg:text-4xl text-editorial tracking-tight leading-none whitespace-nowrap">
          {value}
          <span class="text-xs sm:text-xl lg:text-3xl text-primary">{unit}</span>
        </span>
        <p class="mt-1 sm:mt-2 text-[10px] sm:text-xs font-mono text-editorial/60 truncate">
          {label}
        </p>
      </div>
      <div class="w-full h-8 sm:h-10 md:h-auto md:w-16 lg:w-24 shrink-0 bg-editorial/90 flex items-center justify-center text-on-primary">
        <Icon class="size-4 sm:size-5 lg:size-6 stroke-[2.2] transition-transform duration-200 group-hover/stat:scale-110" />
      </div>
    </div>
  );
}
