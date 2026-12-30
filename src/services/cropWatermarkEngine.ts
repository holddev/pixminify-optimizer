import type {
  NormalizedRect,
  WatermarkMode,
  WatermarkTextConfig,
  WatermarkLogoConfig,
  WatermarkLayoutConfig,
  AnchorPosition,
} from "../lib/stores/cropWatermarkStore";
import {
  WATERMARK_REFERENCE_WIDTH,
  TILED_OPACITY_FACTOR,
  DEFAULT_TILED_TEXT_ROTATION,
  DEFAULT_TILED_LOGO_ROTATION,
} from "../utils/cropGeometry";

export interface RenderOptions {
  rect: NormalizedRect;
  rotation: number; // 0, 90, 180, 270
  fineRotation: number; // -45 to 45
  flipH: boolean;
  flipV: boolean;
  watermarkMode: WatermarkMode;
  watermarkText: WatermarkTextConfig;
  watermarkLogo: WatermarkLogoConfig;
  watermarkLayout: WatermarkLayoutConfig;
}

const MAX_IMAGE_CACHE = 4;
const MAX_LOGO_CACHE = 2;

export class CropWatermarkEngine {
  private imageCache = new Map<string, HTMLImageElement>();
  private logoCache = new Map<string, HTMLImageElement>();

  private setCacheEntry(
    cache: Map<string, HTMLImageElement>,
    key: string,
    img: HTMLImageElement,
    maxSize: number
  ) {
    if (cache.has(key)) {
      cache.delete(key);
    }
    cache.set(key, img);
    while (cache.size > maxSize) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      } else {
        break;
      }
    }
  }

  /**
   * Loads an image URL into an HTMLImageElement with bounded LRU caching.
   */
  async loadImage(src: string): Promise<HTMLImageElement> {
    const cached = this.imageCache.get(src);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      return cached;
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        this.setCacheEntry(this.imageCache, src, img, MAX_IMAGE_CACHE);
        resolve(img);
      };
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  /**
   * Loads a watermark logo from Object URL or Data URL with bounded LRU caching.
   */
  async loadLogo(src: string): Promise<HTMLImageElement> {
    const cached = this.logoCache.get(src);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      return cached;
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.setCacheEntry(this.logoCache, src, img, MAX_LOGO_CACHE);
        resolve(img);
      };
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  /**
   * Computes position coordinates for a given anchor within a canvas.
   */
  private calculateAnchorCoordinates(
    canvasWidth: number,
    canvasHeight: number,
    contentWidth: number,
    contentHeight: number,
    position: AnchorPosition,
    padX: number,
    padY: number
  ): { x: number; y: number } {
    let x = padX;
    let y = padY;

    // Horizontal
    if (
      position.includes("center") &&
      !position.includes("left") &&
      !position.includes("right")
    ) {
      x = (canvasWidth - contentWidth) / 2;
    } else if (position.includes("right")) {
      x = canvasWidth - contentWidth - padX;
    } else {
      x = padX;
    }

    // Vertical
    if (position.startsWith("center") || position === "center") {
      y = (canvasHeight - contentHeight) / 2;
    } else if (position.startsWith("bottom")) {
      y = canvasHeight - contentHeight - padY;
    } else {
      y = padY;
    }

    return { x, y };
  }

  /**
   * Renders the complete transformed, cropped and watermarked image onto a target canvas.
   */
  async renderToCanvas(
    targetCanvas: HTMLCanvasElement,
    imageSrc: string,
    options: RenderOptions,
    scaleDownMaxDim?: number
  ): Promise<{ naturalWidth: number; naturalHeight: number }> {
    const img = await this.loadImage(imageSrc);

    // 1. Prepare base canvas with rotations and flips applied
    const totalRotation =
      (options.rotation + options.fineRotation) * (Math.PI / 180);
    const isTransposed = Math.abs(options.rotation % 180) === 90;

    const baseW = isTransposed ? img.naturalHeight : img.naturalWidth;
    const baseH = isTransposed ? img.naturalWidth : img.naturalHeight;

    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = baseW;
    baseCanvas.height = baseH;
    const baseCtx = baseCanvas.getContext("2d");
    if (!baseCtx) throw new Error("Could not create 2D canvas context");

    baseCtx.save();
    baseCtx.translate(baseW / 2, baseH / 2);
    baseCtx.rotate(totalRotation);
    baseCtx.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1);
    baseCtx.drawImage(
      img,
      -img.naturalWidth / 2,
      -img.naturalHeight / 2,
      img.naturalWidth,
      img.naturalHeight
    );
    baseCtx.restore();

    // 2. Compute cropped region in transformed base coordinates
    const cropX = Math.round(options.rect.x * baseW);
    const cropY = Math.round(options.rect.y * baseH);
    const cropW = Math.max(1, Math.round(options.rect.width * baseW));
    const cropH = Math.max(1, Math.round(options.rect.height * baseH));

    // Optional downscaling for fast previews
    let destW = cropW;
    let destH = cropH;
    if (scaleDownMaxDim && (destW > scaleDownMaxDim || destH > scaleDownMaxDim)) {
      const ratio = Math.min(scaleDownMaxDim / destW, scaleDownMaxDim / destH);
      destW = Math.max(1, Math.round(destW * ratio));
      destH = Math.max(1, Math.round(destH * ratio));
    }

    targetCanvas.width = destW;
    targetCanvas.height = destH;
    const ctx = targetCanvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire target canvas context");

    ctx.clearRect(0, 0, destW, destH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // Draw the cropped slice
    ctx.drawImage(baseCanvas, cropX, cropY, cropW, cropH, 0, 0, destW, destH);

    // 3. Render Watermark scaled uniformly to WATERMARK_REFERENCE_WIDTH
    await this.drawWatermark(ctx, destW, destH, options);

    return { naturalWidth: cropW, naturalHeight: cropH };
  }

  /**
   * Composites the configured watermark (text or logo) onto the destination context.
   * Uses `width / WATERMARK_REFERENCE_WIDTH` so preview and full-resolution export
   * match 1:1 regardless of source resolution.
   */
  private async drawWatermark(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    options: RenderOptions
  ): Promise<void> {
    const layout = options.watermarkLayout;
    const refScale = width / WATERMARK_REFERENCE_WIDTH;

    if (options.watermarkMode === "text" && options.watermarkText.text.trim()) {
      const cfg = options.watermarkText;
      const effectiveFontSize = Math.max(8, Math.round(cfg.fontSize * refScale));

      ctx.save();
      ctx.font = `600 ${effectiveFontSize}px ${cfg.fontFamily}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";

      const metrics = ctx.measureText(cfg.text);
      const textWidth = metrics.width;
      const textHeight = effectiveFontSize * 1.2;

      const padX = Math.round(layout.paddingX * refScale);
      const padY = Math.round(layout.paddingY * refScale);

      if (layout.isTiled) {
        ctx.globalAlpha = (cfg.opacity / 100) * TILED_OPACITY_FACTOR;
        const spacing = Math.max(24, Math.round(layout.tileSpacing * refScale));
        const stepX = Math.max(24, textWidth + spacing);
        const stepY = Math.max(24, textHeight + spacing);
        const angleRad =
          (cfg.rotation || DEFAULT_TILED_TEXT_ROTATION) * (Math.PI / 180);

        for (let x = -width * 0.5; x < width * 1.5; x += stepX) {
          for (let y = -height * 0.5; y < height * 1.5; y += stepY) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angleRad);
            this.renderSingleText(ctx, cfg.text, cfg, 0, 0, refScale);
            ctx.restore();
          }
        }
      } else {
        ctx.globalAlpha = cfg.opacity / 100;
        const coords = this.calculateAnchorCoordinates(
          width,
          height,
          textWidth,
          textHeight,
          layout.position,
          padX,
          padY
        );

        const centerX = coords.x + textWidth / 2;
        const centerY = coords.y + textHeight / 2;
        const angleRad = cfg.rotation * (Math.PI / 180);

        ctx.translate(centerX, centerY);
        if (cfg.rotation !== 0) ctx.rotate(angleRad);
        this.renderSingleText(ctx, cfg.text, cfg, 0, 0, refScale);
      }

      ctx.restore();
    } else if (
      options.watermarkMode === "logo" &&
      options.watermarkLogo.dataUrl
    ) {
      const cfg = options.watermarkLogo;
      try {
        const logoImg = await this.loadLogo(cfg.dataUrl);
        const logoAspect = logoImg.naturalWidth / (logoImg.naturalHeight || 1);

        const logoWidth = Math.max(12, width * (cfg.scale / 100));
        const logoHeight = logoWidth / logoAspect;

        const padX = Math.round(layout.paddingX * refScale);
        const padY = Math.round(layout.paddingY * refScale);

        ctx.save();

        if (layout.isTiled) {
          ctx.globalAlpha = (cfg.opacity / 100) * TILED_OPACITY_FACTOR;
          const spacing = Math.max(24, Math.round(layout.tileSpacing * refScale));
          const stepX = Math.max(24, logoWidth + spacing);
          const stepY = Math.max(24, logoHeight + spacing);
          const angleRad =
            (cfg.rotation || DEFAULT_TILED_LOGO_ROTATION) * (Math.PI / 180);

          for (let x = -width * 0.5; x < width * 1.5; x += stepX) {
            for (let y = -height * 0.5; y < height * 1.5; y += stepY) {
              ctx.save();
              ctx.translate(x, y);
              ctx.rotate(angleRad);
              ctx.drawImage(
                logoImg,
                -logoWidth / 2,
                -logoHeight / 2,
                logoWidth,
                logoHeight
              );
              ctx.restore();
            }
          }
        } else {
          ctx.globalAlpha = cfg.opacity / 100;
          const coords = this.calculateAnchorCoordinates(
            width,
            height,
            logoWidth,
            logoHeight,
            layout.position,
            padX,
            padY
          );

          const centerX = coords.x + logoWidth / 2;
          const centerY = coords.y + logoHeight / 2;
          const angleRad = cfg.rotation * (Math.PI / 180);

          ctx.translate(centerX, centerY);
          if (cfg.rotation !== 0) ctx.rotate(angleRad);
          ctx.drawImage(
            logoImg,
            -logoWidth / 2,
            -logoHeight / 2,
            logoWidth,
            logoHeight
          );
        }

        ctx.restore();
      } catch (err) {
        console.warn("Failed to composite logo watermark:", err);
      }
    }
  }

  /**
   * Helper to draw text with proportional shadow and outline.
   */
  private renderSingleText(
    ctx: CanvasRenderingContext2D,
    text: string,
    cfg: WatermarkTextConfig,
    x: number,
    y: number,
    refScale: number
  ) {
    if (cfg.hasShadow) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
      ctx.shadowBlur = Math.max(1.5, 6 * refScale);
      ctx.shadowOffsetX = Math.max(0.5, 1.5 * refScale);
      ctx.shadowOffsetY = Math.max(0.5, 1.5 * refScale);
    } else {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }

    if (cfg.hasOutline) {
      ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";
      ctx.lineWidth = Math.max(1, 3 * refScale);
      ctx.lineJoin = "round";
      ctx.strokeText(text, x, y);
    }

    ctx.fillStyle = cfg.color;
    ctx.fillText(text, x, y);
  }

  /**
   * Exports full resolution processed image as a Blob.
   */
  async exportBlob(
    imageSrc: string,
    options: RenderOptions,
    format: "image/png" | "image/jpeg" | "image/webp" = "image/png",
    quality: number = 0.95
  ): Promise<Blob> {
    const exportCanvas = document.createElement("canvas");
    await this.renderToCanvas(exportCanvas, imageSrc, options);

    return new Promise((resolve, reject) => {
      exportCanvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Canvas blob export failed"));
        },
        format,
        quality
      );
    });
  }
}

export const cropWatermarkEngine = new CropWatermarkEngine();
