import { useState, useRef, useEffect } from "preact/hooks";
import {
  Columns2Icon,
  SearchIcon,
  ActivityIcon,
  ZapIcon,
  ShieldCheckIcon,
  ChevronsLeftRightIcon,
} from "lucide-preact";
import { cn, formatBytes, resolveCompressionStats } from "../../lib/utils";
import { useElementSize } from "../../hooks/useElementSize";
import { DemoPresetSelector } from "./demo/DemoPresetSelector";
import { DemoStatCard, type DemoStatCardProps } from "./demo/DemoStatCard";
import {
  DemoLoupeOverlay,
  DEFAULT_LOUPE_ZOOM,
  clampLoupeZoom,
} from "./demo/DemoLoupeOverlay";

export interface DemoPreset {
  id: string;
  label: string;
  src: string;
  optimizedSrc: string;
  originalBytes: number;
  compressedBytes: number;
  format: string;
}

interface CompressorDemoInteractiveProps {
  presets: DemoPreset[];
}

type ViewMode = "split" | "loupe";

function preloadAndDecode(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.src = src;

    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === "function") {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
      return;
    }

    const done = () => {
      if (typeof img.decode === "function") {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };

    img.onload = done;
    img.onerror = () => resolve();
  });
}

export default function CompressorDemoInteractive({
  presets,
}: CompressorDemoInteractiveProps) {
  const initialId = presets[0]?.id ?? "naturaleza";
  const [activeId, setActiveId] = useState<string>(initialId);
  const [displayedId, setDisplayedId] = useState<string>(initialId);
  const [mode, setMode] = useState<ViewMode>("split");
  const [splitPos, setSplitPos] = useState<number>(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  // Posición normalizada [0..100] y zoom real [100%..500%] para la lupa
  const [loupePos, setLoupePos] = useState<{ x: number; y: number }>({
    x: 42,
    y: 48,
  });
  const [isDraggingLoupe, setIsDraggingLoupe] = useState(false);
  const [loupeZoom, setLoupeZoom] = useState<number>(DEFAULT_LOUPE_ZOOM);

  const stageRef = useRef<HTMLDivElement>(null);
  const loupeVpRef = useRef<HTMLDivElement>(null);
  const loadedPairsRef = useRef<Set<string>>(new Set([initialId]));
  const switchTokenRef = useRef<number>(0);

  const stageSize = useElementSize(stageRef);
  const loupeVpSize = useElementSize(
    loupeVpRef,
    { width: 240, height: 168 },
    mode === "loupe"
  );

  // Precarga y decodifica ambos archivos (.jpeg y .webp) en paralelo para evitar parpadeo desfasado
  const ensurePairReady = (preset: DemoPreset): Promise<void> => {
    if (loadedPairsRef.current.has(preset.id)) return Promise.resolve();
    return Promise.all([
      preloadAndDecode(preset.src),
      preloadAndDecode(preset.optimizedSrc),
    ]).then(() => {
      loadedPairsRef.current.add(preset.id);
    });
  };

  const handlePrefetchPreset = (id: string) => {
    const preset = presets.find((p) => p.id === id);
    if (preset) void ensurePairReady(preset);
  };

  const handleSelectPreset = (id: string) => {
    setActiveId(id);
    if (id === displayedId) return;

    const target = presets.find((p) => p.id === id);
    if (!target) return;

    if (loadedPairsRef.current.has(id)) {
      setDisplayedId(id);
      return;
    }

    const token = ++switchTokenRef.current;
    void ensurePairReady(target).then(() => {
      if (switchTokenRef.current === token) {
        setDisplayedId(id);
      }
    });
  };

  // Listener nativo no-pasivo para que la rueda del mouse haga zoom sin scrollear la página
  useEffect(() => {
    if (mode !== "loupe") return;
    const el = stageRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setLoupeZoom((prev) => clampLoupeZoom(prev + (e.deltaY < 0 ? 25 : -25)));
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [mode]);

  const adjustLoupeZoom = (delta: number) => {
    setLoupeZoom((prev) => clampLoupeZoom(prev + delta));
  };

  // Preset activo (métricas) y preset ya decodificado en el lienzo (evita desfase izq/der)
  const current: DemoPreset =
    presets.find((p) => p.id === activeId) || presets[0];
  const displayed: DemoPreset =
    presets.find((p) => p.id === displayedId) || current;

  const updateSplitFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPos(Math.max(4, Math.min(96, pct)));
  };

  const updateLoupeFromClient = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    setLoupePos({ x, y });
  };

  const handleStagePointerDown = (e: PointerEvent) => {
    if (mode === "split") {
      setIsDraggingSplit(true);
      updateSplitFromClientX(e.clientX);
    } else {
      setIsDraggingLoupe(true);
      updateLoupeFromClient(e.clientX, e.clientY);
    }
    try {
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      // Pointer capture opcional
    }
  };

  const handleStagePointerMove = (e: PointerEvent) => {
    if (mode === "split") {
      if (isDraggingSplit) updateSplitFromClientX(e.clientX);
    } else if (isDraggingLoupe) {
      updateLoupeFromClient(e.clientX, e.clientY);
    }
  };

  const handleStagePointerEnd = () => {
    setIsDraggingSplit(false);
    setIsDraggingLoupe(false);
  };

  const stats = resolveCompressionStats({
    originalBytes: current.originalBytes,
    compressedBytes: current.compressedBytes,
  });
  const savedBytes = Math.max(0, current.originalBytes - current.compressedBytes);
  const [savedValue, savedUnit = "KB"] = formatBytes(savedBytes).split(" ");
  const savingText = `${stats.savingsPercent.toFixed(1)}%`;

  const statCards: DemoStatCardProps[] = [
    {
      value: stats.isIncrease
        ? `+${stats.savingsPercent.toFixed(1)}`
        : `-${stats.savingsPercent.toFixed(1)}`,
      unit: "%",
      label: `Ahorro ${current.format}`,
      icon: ActivityIcon,
    },
    {
      value: savedValue,
      unit: ` ${savedUnit}`,
      label: "Peso ahorrado",
      icon: ZapIcon,
    },
    {
      value: "0 ",
      unit: "bytes",
      label: "Zero Upload",
      icon: ShieldCheckIcon,
    },
  ];

  return (
    <div class="space-y-5">
      {/* ── Fila de Demos + Acceso directo al cargador del Hero ── */}
      <DemoPresetSelector
        presets={presets}
        activeId={activeId}
        onSelect={handleSelectPreset}
        onPrefetch={handlePrefetchPreset}
      />

      {/* ── Selector de Modo (Vista Dividida / Lupa de Detalle) ── */}
      <div class="flex flex-wrap items-center gap-3">
        <div class="inline-flex items-center gap-1 p-1 rounded-full bg-obsidian-lighter border border-editorial/12">
          <button
            type="button"
            onClick={() => setMode("split")}
            class={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono font-medium transition-colors cursor-pointer",
              mode === "split"
                ? "bg-primary text-on-primary font-bold"
                : "text-editorial/70 hover:text-editorial"
            )}
          >
            <Columns2Icon class="size-3.5" />
            <span>Vista Dividida</span>
          </button>

          <button
            type="button"
            onClick={() => setMode("loupe")}
            class={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono font-medium transition-colors cursor-pointer",
              mode === "loupe"
                ? "bg-primary text-on-primary font-bold"
                : "text-editorial/70 hover:text-editorial"
            )}
          >
            <SearchIcon class="size-3.5" />
            <span>Lupa de Detalle</span>
          </button>
        </div>

        {mode === "loupe" && (
          <span class="hidden sm:inline text-[11px] font-mono text-editorial/45">
            Haz clic o arrastra el recuadro · Rueda del mouse para zoom
          </span>
        )}
      </div>

      {/* ── Grid Principal: Comparador (Izq) + 3 Métricas (Der) ── */}
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Comparador Visual */}
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerEnd}
          onPointerCancel={handleStagePointerEnd}
          onPointerLeave={handleStagePointerEnd}
          class={cn(
            "lg:col-span-8 relative isolate aspect-[16/10] w-full rounded-2xl overflow-hidden border border-editorial/15 bg-obsidian-light shadow-[0_24px_60px_rgba(0,0,0,0.45)] select-none touch-none",
            mode === "split"
              ? "cursor-ew-resize"
              : isDraggingLoupe
                ? "cursor-grabbing"
                : "cursor-crosshair"
          )}
        >
          {/* Capa Optimizada (lado derecho completo) */}
          <img
            src={displayed.optimizedSrc}
            alt={`${displayed.label} optimizada`}
            class="block absolute inset-0 w-full h-full object-cover pointer-events-none"
            loading="lazy"
            decoding="async"
            draggable={false}
          />

          {/* Capa Original (recortada al lado izquierdo en modo split) */}
          {mode === "split" && (
            <img
              src={displayed.src}
              alt={`${displayed.label} original`}
              class="block absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          )}

          {/* Etiquetas limpias en esquinas superiores (sin porcentaje en móvil para ganar espacio) */}
          <div class="pointer-events-none absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-20 px-2.5 sm:px-3 py-1 rounded-full bg-obsidian/80 backdrop-blur-md border border-white/10 text-[10px] sm:text-[11px] font-mono text-editorial">
            Original · <strong class="text-white">{stats.originalText}</strong>
          </div>

          <div class="pointer-events-none absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-20 px-2.5 sm:px-3 py-1 rounded-full bg-obsidian/80 backdrop-blur-md border border-primary/35 text-[10px] sm:text-[11px] font-mono text-primary">
            {current.format} · <strong>{stats.compressedText}</strong>
            <span class="hidden sm:inline">
              {" "}
              ({stats.isIncrease ? `+${savingText}` : `-${savingText}`})
            </span>
          </div>

          {/* Barra divisoria interactiva (modo split) */}
          {mode === "split" && (
            <div
              class="pointer-events-none absolute top-0 bottom-0 z-20 flex items-center"
              style={{ left: `${splitPos}%` }}
            >
              <div class="absolute top-0 bottom-0 w-0.5 bg-primary -translate-x-1/2 shadow-[0_0_12px_rgba(61,187,154,0.75)]" />
              <div class="relative -translate-x-1/2 size-10 rounded-full bg-primary text-on-primary border-2 border-obsidian shadow-lg flex items-center justify-center">
                <ChevronsLeftRightIcon class="size-4.5 stroke-[2.5]" />
              </div>
            </div>
          )}

          {/* Recuadro de selección + Lupa comparativa con zoom real */}
          {mode === "loupe" && (
            <DemoLoupeOverlay
              originalSrc={displayed.src}
              optimizedSrc={displayed.optimizedSrc}
              format={displayed.format}
              loupeZoom={loupeZoom}
              loupePos={loupePos}
              stageSize={stageSize}
              loupeVpSize={loupeVpSize}
              loupeVpRef={loupeVpRef}
              isDraggingLoupe={isDraggingLoupe}
              onAdjustZoom={adjustLoupeZoom}
              onResetZoom={() => setLoupeZoom(DEFAULT_LOUPE_ZOOM)}
            />
          )}
        </div>

        {/* 3 Tarjetas de Métricas Split (fila de 3 en móvil, columna lateral en escritorio) */}
        <div class="lg:col-span-4 grid grid-cols-3 lg:grid-cols-1 gap-2 sm:gap-4">
          {statCards.map((stat) => (
            <DemoStatCard key={stat.label} {...stat} />
          ))}
        </div>
      </div>
    </div>
  );
}
