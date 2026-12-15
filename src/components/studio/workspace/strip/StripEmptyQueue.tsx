export function StripEmptyQueue() {
  return (
    <div class="flex-1 min-w-0 flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-card/40 border border-white/5 text-[11px] font-mono text-editorial/50 select-none">
      <span class="size-1.5 rounded-full bg-editorial/30" />
      <span class="truncate">
        Cola de imágenes vacía • Arrastra o suelta imágenes en cualquier lugar
      </span>
    </div>
  );
}
