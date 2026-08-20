import { cn } from "../../lib/utils";

interface Props {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  class?: string;
  color?: "emerald" | "lime" | "cyan";
}

const COLOR_STYLES = {
  emerald: {
    activeTrack: "bg-emerald-500/25 border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.25)]",
    activeThumb: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]",
    activeText: "text-slate-200",
  },
  lime: {
    activeTrack: "bg-lime-500/25 border-lime-500/50 shadow-[0_0_10px_rgba(132,204,22,0.25)]",
    activeThumb: "bg-lime-400 shadow-[0_0_8px_rgba(163,230,53,0.8)]",
    activeText: "text-slate-200",
  },
  cyan: {
    activeTrack: "bg-cyan-500/25 border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.25)]",
    activeThumb: "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]",
    activeText: "text-slate-200",
  },
};

export function Toggle({
  label,
  checked,
  onChange,
  class: className,
  color = "emerald",
}: Props) {
  const styles = COLOR_STYLES[color] || COLOR_STYLES.emerald;

  return (
    <label
      class={cn(
        "py-0.5 flex items-center justify-between gap-3 cursor-pointer group select-none",
        className
      )}
    >
      <div class="flex flex-col">
        <span
          class={cn(
            "text-[10px]  font-mono font-medium transition-colors",
            checked ? styles.activeText : "text-slate-400 group-hover:text-slate-300"
          )}
        >
          {label}
        </span>
      </div>

      <div class="relative flex-shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
          class="sr-only peer"
        />
        {/* Track */}
        <div
          class={cn(
            "w-8 h-4.5 rounded-full transition-all duration-200 border",
            checked
              ? styles.activeTrack
              : "bg-white/4 border-white/10 group-hover:border-white/20"
          )}
        />
        {/* Thumb */}
        <div
          class={cn(
            "absolute top-[3px] w-3 h-3 rounded-full transition-all duration-200",
            checked
              ? "left-[17px] " + styles.activeThumb
              : "left-[3px] bg-slate-500 group-hover:bg-slate-400"
          )}
        />
      </div>
    </label>
  );
}
