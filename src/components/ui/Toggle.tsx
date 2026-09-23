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
}: Props) {
  return (
    <label
      class={cn(
        "py-1 flex items-center justify-between gap-3 cursor-pointer group select-none",
        className
      )}
    >
      <div class="flex flex-col">
        <span
          class={cn(
            "text-xs font-mono font-medium transition-colors",
            checked ? "text-editorial/95 font-semibold" : "text-editorial/75 group-hover:text-editorial"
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
        {/* Track: bg-card/60 -> active bg-primary */}
        <div
          class={cn(
            "w-9 h-5 rounded-full transition-all duration-200 border",
            checked
              ? "bg-primary border-primary shadow-[0_0_12px_rgba(61,187,154,0.4)]"
              : "bg-card/60 border-white/15 group-hover:border-white/25"
          )}
        />
        {/* Thumb */}
        <div
          class={cn(
            "absolute top-[3px] w-3.5 h-3.5 rounded-full transition-all duration-200 shadow-sm",
            checked
              ? "left-[19px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.6)]"
              : "left-[3px] bg-editorial/60 group-hover:bg-editorial"
          )}
        />
      </div>
    </label>
  );
}
