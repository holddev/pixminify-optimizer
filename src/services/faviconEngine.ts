import type {
  FaviconAppearanceConfig,
  PwaManifestConfig,
  FaviconPackageOptions,
} from "../lib/stores/faviconStore";
import { createIcoBlob, type IcoFrame } from "../utils/icoEncoder";
import { downloadFilesAsZip, type ZipEntry } from "../utils/zip";

export interface FaviconItemResult {
  id: string;
  name: string;
  size: number;
  width: number;
  height: number;
  blob: Blob;
  previewUrl: string;
}

const MAX_IMAGE_CACHE = 4;

export class FaviconEngine {
  private imageCache = new Map<string, HTMLImageElement>();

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
        if (this.imageCache.has(src)) {
          this.imageCache.delete(src);
        }
        this.imageCache.set(src, img);
        while (this.imageCache.size > MAX_IMAGE_CACHE) {
          const oldestKey = this.imageCache.keys().next().value;
          if (oldestKey !== undefined) this.imageCache.delete(oldestKey);
          else break;
        }
        resolve(img);
      };
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  /**
   * Renders a favicon to a new Canvas of specified dimensions applying
   * padding, background fill, and corner radius mask.
   */
  renderFaviconCanvas(
    img: HTMLImageElement,
    size: number,
    appearance: FaviconAppearanceConfig
  ): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire 2D canvas context");

    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const hasRadius = appearance.cornerRadius > 0;
    const maxRadius = size / 2;
    const radiusPx = Math.min(maxRadius, (appearance.cornerRadius / 50) * maxRadius);

    // 1. Compute Inner Content Bounds with Padding
    const padPx = Math.round((appearance.padding / 100) * (size / 2));
    const destW = Math.max(1, size - padPx * 2);
    const destH = destW; // Always square 1:1
    const destX = padPx;
    const destY = padPx;

    // 2. Center-Crop 1:1 from source image (crop out excess lateral/vertical areas)
    // Ensures non-square images (e.g. 9:16 or 16:9) never leave empty bars or deform into ovals
    const naturalW = img.naturalWidth || img.width || 1;
    const naturalH = img.naturalHeight || img.height || 1;
    const cropSize = Math.min(naturalW, naturalH);
    const srcX = Math.round((naturalW - cropSize) / 2);
    const srcY = Math.round((naturalH - cropSize) / 2);
    const srcW = cropSize;
    const srcH = cropSize;

    if (appearance.hasBackground) {
      // MODE A: Solid background tile with corner radius
      ctx.save();
      if (hasRadius) {
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(0, 0, size, size, radiusPx);
        } else {
          this.drawRoundedRectPath(ctx, 0, 0, size, size, radiusPx);
        }
        ctx.closePath();
        ctx.clip();
      }

      ctx.fillStyle = appearance.backgroundColor || "#ffffff";
      ctx.fillRect(0, 0, size, size);

      // Draw center-cropped 1:1 image inside background tile
      ctx.drawImage(img, srcX, srcY, srcW, srcH, destX, destY, destW, destH);
      ctx.restore();
    } else {
      // MODE B: Transparent background - clip 1:1 image bounds directly
      ctx.save();
      if (hasRadius) {
        // Because destW === destH, radius at 50% guarantees a 100% mathematically perfect circle
        const imgRadiusPx = Math.min(
          destW / 2,
          (appearance.cornerRadius / 50) * (destW / 2)
        );

        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(destX, destY, destW, destH, imgRadiusPx);
        } else {
          this.drawRoundedRectPath(ctx, destX, destY, destW, destH, imgRadiusPx);
        }
        ctx.closePath();
        ctx.clip();
      }

      ctx.drawImage(img, srcX, srcY, srcW, srcH, destX, destY, destW, destH);
      ctx.restore();
    }

    return canvas;
  }

  /**
   * Helper to draw a smooth rounded rectangle path using arcTo.
   */
  private drawRoundedRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /**
   * Converts a canvas into a PNG Blob.
   */
  canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas toBlob failed"));
      }, "image/png");
    });
  }

  /**
   * Converts a canvas into a PNG Uint8Array buffer for ICO embedding.
   */
  async canvasToPngBuffer(canvas: HTMLCanvasElement): Promise<Uint8Array> {
    const blob = await this.canvasToBlob(canvas);
    const arrayBuffer = await blob.arrayBuffer();
    return new Uint8Array(arrayBuffer);
  }

  /**
   * Generates a multi-resolution favicon.ico embedding 16x16, 32x32 and 48x48 frames.
   */
  async generateIcoBlob(
    img: HTMLImageElement,
    appearance: FaviconAppearanceConfig
  ): Promise<Blob> {
    const sizes = [16, 32, 48];
    const frames: IcoFrame[] = [];

    for (const size of sizes) {
      const canvas = this.renderFaviconCanvas(img, size, appearance);
      const pngBuffer = await this.canvasToPngBuffer(canvas);
      frames.push({
        width: size,
        height: size,
        pngBuffer,
      });
    }

    return createIcoBlob(frames);
  }

  /**
   * Generates formatted site.webmanifest JSON string.
   */
  generateManifestJson(
    manifest: PwaManifestConfig,
    options: FaviconPackageOptions
  ): string {
    const icons: { src: string; sizes: string; type: string; purpose?: string }[] = [];

    if (options.includePwa192) {
      icons.push({
        src: "/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any maskable",
      });
    }

    if (options.includePwa512) {
      icons.push({
        src: "/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      });
    }

    const manifestObj = {
      name: manifest.name || "Mi Aplicación Web",
      short_name: manifest.shortName || "App",
      icons,
      theme_color: manifest.themeColor || "#3dbb9a",
      background_color: manifest.backgroundColor || "#0d1117",
      display: manifest.display || "standalone",
      start_url: manifest.startUrl || "/",
    };

    return JSON.stringify(manifestObj, null, 2);
  }


  /**
   * Samples corners and edges of the image to auto-detect the dominant background color.
   */
  detectBorderColor(img: HTMLImageElement): string {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext("2d");
      if (!ctx) return "#0f172a";

      ctx.drawImage(img, 0, 0, 32, 32);
      const data = ctx.getImageData(0, 0, 32, 32).data;

      // Sample 4 corner pixels
      const cornerIndices = [
        0, // top-left
        (31) * 4, // top-right
        (31 * 32) * 4, // bottom-left
        (31 * 32 + 31) * 4, // bottom-right
      ];

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;

      for (const idx of cornerIndices) {
        const a = data[idx + 3];
        if (a > 128) {
          rSum += data[idx];
          gSum += data[idx + 1];
          bSum += data[idx + 2];
          count++;
        }
      }

      if (count === 0) return "#ffffff"; // transparent corners default to white

      const r = Math.round(rSum / count).toString(16).padStart(2, "0");
      const g = Math.round(gSum / count).toString(16).padStart(2, "0");
      const b = Math.round(bSum / count).toString(16).padStart(2, "0");

      return `#${r}${g}${b}`;
    } catch {
      return "#0f172a";
    }
  }

  /**
   * Packs the complete favicon package and initiates streaming download with client-zip.
   */
  async downloadPackageZip(
    img: HTMLImageElement,
    appearance: FaviconAppearanceConfig,
    manifest: PwaManifestConfig,
    options: FaviconPackageOptions,
    zipBaseName: string = "favicons"
  ): Promise<void> {
    const entries: ZipEntry[] = [];

    // 1. Multi-resolution favicon.ico
    if (options.includeIco) {
      const icoBlob = await this.generateIcoBlob(img, appearance);
      entries.push({ name: "favicon.ico", input: icoBlob });
    }

    // 2. Standard PNG icons
    if (options.includePng16) {
      const c16 = this.renderFaviconCanvas(img, 16, appearance);
      entries.push({ name: "favicon-16x16.png", input: await this.canvasToBlob(c16) });
    }

    if (options.includePng32) {
      const c32 = this.renderFaviconCanvas(img, 32, appearance);
      entries.push({ name: "favicon-32x32.png", input: await this.canvasToBlob(c32) });
    }

    if (options.includePng48) {
      const c48 = this.renderFaviconCanvas(img, 48, appearance);
      entries.push({ name: "favicon-48x48.png", input: await this.canvasToBlob(c48) });
    }

    if (options.includeAppleTouch) {
      const c180 = this.renderFaviconCanvas(img, 180, appearance);
      entries.push({ name: "apple-touch-icon.png", input: await this.canvasToBlob(c180) });
    }

    if (options.includePwa192) {
      const c192 = this.renderFaviconCanvas(img, 192, appearance);
      entries.push({ name: "android-chrome-192x192.png", input: await this.canvasToBlob(c192) });
    }

    if (options.includePwa512) {
      const c512 = this.renderFaviconCanvas(img, 512, appearance);
      entries.push({ name: "android-chrome-512x512.png", input: await this.canvasToBlob(c512) });
    }

    if (options.includeCustomSize && options.customSize > 0) {
      const customCanvas = this.renderFaviconCanvas(img, options.customSize, appearance);
      entries.push({
        name: `favicon-${options.customSize}x${options.customSize}.png`,
        input: await this.canvasToBlob(customCanvas),
      });
    }

    // 3. Web App Manifest
    if (options.includeManifest) {
      const jsonStr = this.generateManifestJson(manifest, options);
      entries.push({
        name: "site.webmanifest",
        input: new Blob([jsonStr], { type: "application/manifest+json" }),
      });
    }


    await downloadFilesAsZip(entries, `${zipBaseName}-package.zip`);
  }
}

export const faviconEngine = new FaviconEngine();
