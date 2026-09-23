import { useState, useEffect } from "preact/hooks";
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
    bar: "from-primary to-primary-light",
    text: "text-primary",
    badge: "bg-primary/15 border-primary/30 text-primary shadow-[0_0_8px_rgba(61,187,154,0.18)] focus-within:border-primary/60 focus-within:ring-1 focus-within:ring-primary/40",
  },
  lime: {
    bar: "from-neon-lime to-primary",
    text: "text-neon-lime",
    badge: "bg-neon-lime/15 border-neon-lime/30 text-neon-lime shadow-[0_0_8px_rgba(132,204,22,0.18)] focus-within:border-neon-lime/60 focus-within:ring-1 focus-within:ring-neon-lime/40",
  },
  cyan: {
    bar: "from-cyan-glow to-primary",
    text: "text-cyan-glow",
    badge: "bg-cyan-glow/15 border-cyan-glow/30 text-cyan-glow shadow-[0_0_8px_rgba(6,182,212,0.18)] focus-within:border-cyan-glow/60 focus-within:ring-1 focus-within:ring-cyan-glow/40",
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

  const [localVal, setLocalVal] = useState<string | number>(value);

  useEffect(() => {
    setLocalVal(value);
  }, [value]);

  const handleInputChange = (e: Event) => {
    const raw = (e.target as HTMLInputElement).value;
    setLocalVal(raw);
    const num = Number(raw);
    if (raw !== "" && !isNaN(num) && num >= min && num <= max) {
      onChange(num);
    }
  };

  const handleBlur = () => {
    const num = Number(localVal);
    if (isNaN(num) || localVal === "") {
      setLocalVal(value);
    } else {
      const clamped = Math.min(max, Math.max(min, num));
      setLocalVal(clamped);
      onChange(clamped);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      (e.target as HTMLInputElement).blur();
    }
  };

  return (
    <div class={cn("group/slider", className)}>
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-mono tracking-wider text-editorial/80 font-medium group-hover/slider:text-editorial transition-colors">
          {label}
        </span>
        <div
          class={cn(
            "flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[11px] font-mono font-bold tabular-nums transition-all",
            activeColor.badge
          )}
        >
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={localVal}
            onInput={handleInputChange}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            class="min-w-[28px] max-w-[44px] text-right bg-transparent border-0 outline-none p-0 text-inherit font-mono font-bold select-all cursor-text [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            aria-label={`${label} valor`}
          />
          {unit && (
            <span class="text-[10px] opacity-75 select-none shrink-0">
              {unit}
            </span>
          )}
        </div>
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
            background: `linear-gradient(to right, #3DBB9A 0%, #4ECBAA ${percentage}%, rgba(255,255,255,0.08) ${percentage}%)`,
          }}
        />
        <div class="flex justify-between items-center px-0.5">
          <span class="text-[9px] text-editorial/50 font-mono">
            {min}
            {unit}
          </span>
          <span class="text-[9px] text-editorial/50 font-mono">
            {max}
            {unit}
          </span>
        </div>
      </div>
    </div>
  );
}
