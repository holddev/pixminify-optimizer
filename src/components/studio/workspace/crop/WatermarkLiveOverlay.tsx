import {
  watermarkMode,
  watermarkText,
  watermarkLogo,
  watermarkLayout,
  type AnchorPosition,
} from "../../../../lib/stores/cropWatermarkStore";

export function WatermarkLiveOverlay() {
  const mode = watermarkMode.value;
  const textCfg = watermarkText.value;
  const logoCfg = watermarkLogo.value;
  const layout = watermarkLayout.value;

  // Don't render if text is empty or logo is not uploaded
  if (mode === "text" && !textCfg.text.trim()) return null;
  if (mode === "logo" && !logoCfg.dataUrl) return null;

  // Position style helper
  const getPositionStyles = (pos: AnchorPosition, padX: number, padY: number) => {
    const styles: Record<string, string> = { position: "absolute" };

    // Horizontal
    if (pos.includes("left")) {
      styles.left = `${padX}px`;
    } else if (pos.includes("right")) {
      styles.right = `${padX}px`;
    } else {
      styles.left = "50%";
    }

    // Vertical
    if (pos.startsWith("top")) {
      styles.top = `${padY}px`;
    } else if (pos.startsWith("bottom")) {
      styles.bottom = `${padY}px`;
    } else {
      styles.top = "50%";
    }

    return styles;
  };

  const getTransform = (pos: AnchorPosition, rotationDeg: number) => {
    const translates: string[] = [];
    if (pos === "top-center" || pos === "bottom-center" || pos === "center") {
      translates.push("translateX(-50%)");
    }
    if (pos === "center-left" || pos === "center-right" || pos === "center") {
      translates.push("translateY(-50%)");
    }
    if (rotationDeg !== 0) {
      translates.push(`rotate(${rotationDeg}deg)`);
    }
    return translates.join(" ") || undefined;
  };

  // ── MODO MOSAICO (REPETIDO) ──
  if (layout.isTiled) {
    const tileItems = Array.from({ length: 24 });
    const rot = mode === "text" ? textCfg.rotation || -30 : logoCfg.rotation || -25;
    const opacity = (mode === "text" ? textCfg.opacity : logoCfg.opacity) / 100;

    return (
      <div
        class="absolute inset-0 pointer-events-none overflow-hidden select-none z-10 flex flex-wrap items-center justify-around content-around p-4"
        style={{ opacity: opacity * 0.55 }}
      >
        {tileItems.map((_, i) => (
          <div
            key={i}
            class="m-4 flex items-center justify-center shrink-0"
            style={{ transform: `rotate(${rot}deg)` }}
          >
            {mode === "text" ? (
              <span
                class="font-semibold whitespace-nowrap"
                style={{
                  fontFamily: textCfg.fontFamily,
                  fontSize: `${Math.max(12, Math.round(textCfg.fontSize * 0.7))}px`,
                  color: textCfg.color,
                  textShadow: textCfg.hasShadow ? "2px 2px 4px rgba(0,0,0,0.85)" : "none",
                  WebkitTextStroke: textCfg.hasOutline ? "1px rgba(0,0,0,0.9)" : "none",
                }}
              >
                {textCfg.text}
              </span>
            ) : (
              <img
                src={logoCfg.dataUrl!}
                alt="Logo Tiled"
                class="object-contain"
                style={{
                  width: `${Math.max(24, Math.round(logoCfg.scale * 1.5))}px`,
                  maxHeight: "60px",
                }}
              />
            )}
          </div>
        ))}
      </div>
    );
  }

  // ── MODO ANCLAJE ÚNICO ──
  const posStyles = getPositionStyles(layout.position, layout.paddingX, layout.paddingY);

  if (mode === "text") {
    const transform = getTransform(layout.position, textCfg.rotation);
    return (
      <div
        class="pointer-events-none select-none z-10 whitespace-nowrap"
        style={{
          ...posStyles,
          transform,
          opacity: textCfg.opacity / 100,
        }}
      >
        <span
          class="font-semibold block leading-tight tracking-normal"
          style={{
            fontFamily: textCfg.fontFamily,
            fontSize: `${textCfg.fontSize}px`,
            color: textCfg.color,
            textShadow: textCfg.hasShadow ? "2px 2px 5px rgba(0,0,0,0.85)" : "none",
            WebkitTextStroke: textCfg.hasOutline ? "1.5px rgba(0,0,0,0.9)" : "none",
          }}
        >
          {textCfg.text}
        </span>
      </div>
    );
  }

  // mode === "logo"
  const transform = getTransform(layout.position, logoCfg.rotation);
  return (
    <div
      class="pointer-events-none select-none z-10 flex items-center justify-center"
      style={{
        ...posStyles,
        transform,
        opacity: logoCfg.opacity / 100,
        width: `${logoCfg.scale}%`,
        maxWidth: "80%",
      }}
    >
      <img
        src={logoCfg.dataUrl!}
        alt="Marca de Agua Logo"
        class="max-w-full h-auto object-contain drop-shadow-md"
      />
    </div>
  );
}
