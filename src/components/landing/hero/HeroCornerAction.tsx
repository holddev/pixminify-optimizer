import { ArrowRight, ZapIcon } from "lucide-preact";
import { hasImages, imageCount } from "../../../lib/stores/uploadedImagesStore";
import { Button } from "../../ui/Button";

interface HeroCornerActionProps {
  onPickFiles: () => void;
}

/**
 * Isolated corner-cutout CTA button: switches from "Comenzar" to "Ir al Studio (N)"
 * without re-rendering the rest of HeroUploadCard.
 */
export function HeroCornerAction({ onPickFiles }: HeroCornerActionProps) {
  const hasAny = hasImages.value;
  const count = imageCount.value;

  return (
    <div class="absolute top-0 right-0 z-20 bg-obsidian rounded-bl-2xl pb-2.5 pl-2.5 sm:pb-3 sm:pl-3.5">
      <svg
        class="absolute top-0 right-full size-4 pointer-events-none block fill-obsidian"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M0 0 H16 V16 A16 16 0 0 0 0 0 Z" />
      </svg>

      <svg
        class="absolute top-full right-0 size-4 pointer-events-none block fill-obsidian"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M0 0 H16 V16 A16 16 0 0 0 0 0 Z" />
      </svg>

      <Button
        variant={hasAny ? "solid" : "fill"}
        color="primary"
        fillDirection="right"
        href={hasAny ? "/studio" : undefined}
        onClick={hasAny ? undefined : onPickFiles}
        class="h-9 sm:h-11 px-3.5 sm:px-5 text-xs sm:text-sm font-bold rounded-xl!"
      >
        {hasAny ? (
          <>
            <span>
              <span class="hidden sm:inline">Ir al </span>
              {`Studio (${count})`}
            </span>
            <ArrowRight class="size-3.5 sm:size-4" />
          </>
        ) : (
          <>
            <ZapIcon class="size-3.5 sm:size-4" />
            <span>Comenzar</span>
          </>
        )}
      </Button>
    </div>
  );
}
