import type {
  NormalizedRect,
  WatermarkMode,
  WatermarkTextConfig,
  WatermarkLogoConfig,
  WatermarkLayoutConfig,
  AnchorPosition,
} from "../lib/stores/cropWatermarkStore";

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

export class CropWatermarkEngine {
  private imageCache = new Map<string, HTMLImageElement>();
  private logoCache = new Map<string, HTMLImageElement>();

  /**
   * Loads an image URL into an HTMLImageElement with caching.
   */
  async loadImage(src: string): Promise<HTMLImageElement> {
    if (this.imageCache.has(src)) {
      const cached = this.imageCache.get(src)!;
      if (cached.complete) return cached;
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        this.imageCache.set(src, img);
        resolve(img);
      };
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  /**
   * Loads a watermark logo from data URL or File with caching.
   */
  async loadLogo(src: string): Promise<HTMLImageElement> {
    if (this.logoCache.has(src)) {
      const cached = this.logoCache.get(src)!;
      if (cached.complete) return cached;
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.logoCache.set(src, img);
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
    if (position.includes("center") && !position.includes("left") && !position.includes("right")) {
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
    const totalRotation = (options.rotation + options.fineRotation) * (Math.PI / 180);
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

    // Optional downscaling for fast live previews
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

    // 3. Render Watermark
    await this.drawWatermark(ctx, destW, destH, options, destW / cropW);

    return { naturalWidth: cropW, naturalHeight: cropH };
  }

  /**
   * Composites the configured watermark (text or logo) onto the destination context.
   */
  private async drawWatermark(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    options: RenderOptions,
    scaleRatio: number = 1
  ): Promise<void> {
    const layout = options.watermarkLayout;

    if (options.watermarkMode === "text" && options.watermarkText.text.trim()) {
      const cfg = options.watermarkText;
      const effectiveFontSize = Math.max(10, Math.round(cfg.fontSize * scaleRatio));

      ctx.save();
      ctx.font = `600 ${effectiveFontSize}px ${cfg.fontFamily}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";

      const metrics = ctx.measureText(cfg.text);
      const textWidth = metrics.width;
      const textHeight = effectiveFontSize * 1.2;

      const padX = Math.round(layout.paddingX * scaleRatio);
      const padY = Math.round(layout.paddingY * scaleRatio);

      if (layout.isTiled) {
        // Repeated tiled diagonal pattern
        ctx.globalAlpha = (cfg.opacity / 100) * 0.45; // slightly subtler in tile mode
        const spacing = Math.max(80, Math.round(layout.tileSpacing * scaleRatio));
        const angleRad = (cfg.rotation || -30) * (Math.PI / 180);

        for (let x = -width; x < width * 2; x += textWidth + spacing) {
          for (let y = -height; y < height * 2; y += spacing) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angleRad);
            this.renderSingleText(ctx, cfg.text, cfg, 0, 0);
            ctx.restore();
          }
        }
      } else {
        // Single anchor position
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
        this.renderSingleText(ctx, cfg.text, cfg, 0, 0);
      }

      ctx.restore();
    } else if (
      options.watermarkMode === "logo" &&
      options.watermarkLogo.dataUrl
    ) {
      const cfg = options.watermarkLogo;
      try {
        const logoImg = await this.loadLogo(cfg.dataUrl ?? "");
        const logoAspect = logoImg.naturalWidth / (logoImg.naturalHeight || 1);

        // Logo width based on percentage of target canvas width
        const logoWidth = Math.max(16, (width * (cfg.scale / 100)));
        const logoHeight = logoWidth / logoAspect;

        const padX = Math.round(layout.paddingX * scaleRatio);
        const padY = Math.round(layout.paddingY * scaleRatio);

        ctx.save();
        ctx.globalAlpha = cfg.opacity / 100;

        if (layout.isTiled) {
          const spacing = Math.max(60, Math.round(layout.tileSpacing * scaleRatio));
          const angleRad = (cfg.rotation || -25) * (Math.PI / 180);

          for (let x = -width; x < width * 2; x += logoWidth + spacing) {
            for (let y = -height; y < height * 2; y += spacing) {
              ctx.save();
              ctx.translate(x, y);
              ctx.rotate(angleRad);
              ctx.drawImage(logoImg, -logoWidth / 2, -logoHeight / 2, logoWidth, logoHeight);
              ctx.restore();
            }
          }
        } else {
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
          ctx.drawImage(logoImg, -logoWidth / 2, -logoHeight / 2, logoWidth, logoHeight);
        }

        ctx.restore();
      } catch (err) {
        console.warn("Failed to composite logo watermark:", err);
      }
    }
  }

  /**
   * Helper to draw text with optional high contrast shadow and outline.
   */
  private renderSingleText(
    ctx: CanvasRenderingContext2D,
    text: string,
    cfg: WatermarkTextConfig,
    x: number,
    y: number
  ) {
    if (cfg.hasShadow) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetX = 1.5;
      ctx.shadowOffsetY = 1.5;
    } else {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
    }

    if (cfg.hasOutline) {
      ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";
      ctx.lineWidth = 3;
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
