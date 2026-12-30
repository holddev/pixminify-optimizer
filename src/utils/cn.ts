import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const customTwMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: [
        "primary",
        "editorial",
        "obsidian",
        "obsidian-light",
        "obsidian-lighter",
        "card",
        "border-subtle",
        "border-glass",
      ],
    },
  },
});

/**
 * Merge Tailwind classes with deduplication and conditional logic.
 */
export function cn(...inputs: ClassValue[]) {
  return customTwMerge(clsx(inputs));
}

export type { ClassValue };
