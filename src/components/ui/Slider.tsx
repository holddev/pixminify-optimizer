import { cn } from "../../lib/utils";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  class?: string;
  color?: "emerald" | "lime" | "cyan";
}

const COLOR_GRADIENTS = {
  emerald: {
    bar: "from-emerald-500 to-teal-300",
    text: "text-emerald-400",
    badge: "bg-emerald-500/10 border-emerald-500/25 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.12)]",
  },
  lime: {
    bar: "from-lime-500 to-emerald-400",
    text: "text-lime-400",
    badge: "bg-lime-500/10 border-lime-500/25 text-lime-300 shadow-[0_0_8px_rgba(132,204,22,0.12)]",
  },
  cyan: {
    bar: "from-cyan-500 to-teal-300",
    text: "text-cyan-400",
    badge: "bg-cyan-500/10 border-cyan-500/25 text-cyan-300 shadow-[0_0_8px_rgba(6,182,212,0.12)]",
  },
};

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  class: className,
  color = "emerald",
}: Props) {
  const percentage = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const activeColor = COLOR_GRADIENTS[color] || COLOR_GRADIENTS.emerald;

  return (
    <div class={cn("group/slider", className)}>
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-mono tracking-wider text-slate-400 font-medium group-hover/slider:text-slate-300 transition-colors">
          {label}
        </span>
        <span
          class={cn(
            "px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold tabular-nums transition-all",
            activeColor.badge
          )}
        >
          {value}
          {unit}
        </span>
      </div>

      <div class="relative py-0">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onInput={(e) => onChange(Number((e.target as HTMLInputElement).value))}
          class="studio-slider w-full"
          style={{
            background: `linear-gradient(to right, #10B981 0%, #34D399 ${percentage}%, rgba(255,255,255,0.06) ${percentage}%)`,
          }}
        />
        <div class="flex justify-between items-center px-0.5">
          <span class="text-[9px] text-slate-500 font-mono">
            {min}
            {unit}
          </span>
          <span class="text-[9px] text-slate-500 font-mono">
            {max}
            {unit}
          </span>
        </div>
      </div>
    </div>
  );
}
