/**
 * Minimal typographic empty-state note anchored at the bottom-left corner,
 * right above the bottom strip's upload tile.
 */
export function StudioEmptyState() {
  return (
    <div class="flex-1 min-h-0 flex items-end justify-start px-3 py-3 sm:px-5 sm:py-4 select-none pointer-events-none">
      <div class="space-y-1 max-w-sm">
        <p class="font-display font-bold text-sm sm:text-base text-editorial/80 tracking-tight leading-snug">
          Sube al menos una imagen para comenzar
        </p>
        <p class="text-[11px] font-mono text-editorial/45 leading-relaxed">
          Haz clic en <span class="text-primary/80">+</span>, arrastra tus
          archivos o pega con{" "}
          <span class="text-editorial/70">Ctrl + V</span>
        </p>
      </div>
    </div>
  );
}

export default StudioEmptyState;

