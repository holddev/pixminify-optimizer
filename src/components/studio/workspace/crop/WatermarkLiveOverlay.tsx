import {
  watermarkMode,
  watermarkText,
  watermarkLogo,
  watermarkLayout,
  type AnchorPosition,
} from "../../../../lib/stores/cropWatermarkStore";
import {
  WATERMARK_REFERENCE_WIDTH,
  TILED_OPACITY_FACTOR,
  DEFAULT_TILED_TEXT_ROTATION,
  DEFAULT_TILED_LOGO_ROTATION,
} from "../../../../utils/cropGeometry";

interface WatermarkLiveOverlayProps {
  /** Visible width of the active crop box on screen (in CSS pixels) */
  cropDisplayWidth: number;
}

function getPositionStyles(pos: AnchorPosition, padX: number, padY: number) {
  const styles: Record<string, string> = { position: "absolute" };

  if (pos.includes("left")) {
    styles.left = `${padX}px`;
  } else if (pos.includes("right")) {
    styles.right = `${padX}px`;
  } else {
    styles.left = "50%";
  }

  if (pos.startsWith("top")) {
    styles.top = `${padY}px`;
  } else if (pos.startsWith("bottom")) {
    styles.bottom = `${padY}px`;
  } else {
    styles.top = "50%";
  }

  return styles;
}

function getTransform(pos: AnchorPosition, rotationDeg: number) {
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
}

export function WatermarkLiveOverlay({
  cropDisplayWidth,
}: WatermarkLiveOverlayProps) {
  const mode = watermarkMode.value;
  const textCfg = watermarkText.value;
  const logoCfg = watermarkLogo.value;
  const layout = watermarkLayout.value;

  if (mode === "text" && !textCfg.text.trim()) return null;
  if (mode === "logo" && !logoCfg.dataUrl) return null;

  // Match CropWatermarkEngine's `destW / WATERMARK_REFERENCE_WIDTH` 1:1
  const refScale = Math.max(0.05, cropDisplayWidth / WATERMARK_REFERENCE_WIDTH);
  const scaledFontSize = Math.max(6, textCfg.fontSize * refScale);
  const scaledPadX = layout.paddingX * refScale;
  const scaledPadY = layout.paddingY * refScale;
  const scaledStroke = Math.max(0.4, 1.5 * refScale);
  const scaledShadowBlur = Math.max(1, 6 * refScale);
  const scaledShadowOffset = Math.max(0.5, 1.5 * refScale);

  const textStyle = {
    fontFamily: textCfg.fontFamily,
    fontSize: `${scaledFontSize}px`,
    color: textCfg.color,
    textShadow: textCfg.hasShadow
      ? `${scaledShadowOffset}px ${scaledShadowOffset}px ${scaledShadowBlur}px rgba(0,0,0,0.85)`
      : "none",
    WebkitTextStroke: textCfg.hasOutline
      ? `${scaledStroke}px rgba(0,0,0,0.9)`
      : "none",
  };

  // ── MODO MOSAICO (REPETIDO) ──
  if (layout.isTiled) {
    const rot =
      mode === "text"
        ? textCfg.rotation || DEFAULT_TILED_TEXT_ROTATION
        : logoCfg.rotation || DEFAULT_TILED_LOGO_ROTATION;
    const opacity =
      ((mode === "text" ? textCfg.opacity : logoCfg.opacity) / 100) *
      TILED_OPACITY_FACTOR;
    const gapPx = Math.max(12, Math.round(layout.tileSpacing * refScale));
    const logoDisplayWidth = Math.max(12, cropDisplayWidth * (logoCfg.scale / 100));

    return (
      <div
        class="absolute inset-0 pointer-events-none overflow-hidden select-none z-10"
        style={{ opacity }}
      >
        <div
          class="absolute -inset-1/2 flex flex-wrap items-center justify-center content-center"
          style={{ gap: `${gapPx}px` }}
        >
          {Array.from({ length: 36 }).map((_, i) => (
            <div
              key={i}
              class="flex items-center justify-center shrink-0"
              style={{ transform: `rotate(${rot}deg)` }}
            >
              {mode === "text" ? (
                <span class="font-semibold whitespace-nowrap leading-none" style={textStyle}>
                  {textCfg.text}
                </span>
              ) : (
                <img
                  src={logoCfg.dataUrl!}
                  alt=""
                  class="object-contain h-auto"
                  style={{ width: `${logoDisplayWidth}px` }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── MODO ANCLAJE ÚNICO ──
  const posStyles = getPositionStyles(layout.position, scaledPadX, scaledPadY);

  if (mode === "text") {
    const transform = getTransform(layout.position, textCfg.rotation);
    return (
      <div class="absolute inset-0 pointer-events-none overflow-hidden select-none z-10">
        <div
          class="whitespace-nowrap"
          style={{
            ...posStyles,
            transform,
            opacity: textCfg.opacity / 100,
          }}
        >
          <span class="font-semibold block leading-tight tracking-normal" style={textStyle}>
            {textCfg.text}
          </span>
        </div>
      </div>
    );
  }

  // mode === "logo"
  const transform = getTransform(layout.position, logoCfg.rotation);
  return (
    <div class="absolute inset-0 pointer-events-none overflow-hidden select-none z-10">
      <div
        class="flex items-center justify-center"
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
          alt=""
          class="w-full h-auto object-contain"
        />
      </div>
    </div>
  );
}
