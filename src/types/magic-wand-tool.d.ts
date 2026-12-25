declare module "magic-wand-tool" {
  export interface MagicWandImage {
    data: Uint8Array | Uint8ClampedArray;
    width: number;
    height: number;
    bytes: number; // normalmente 4 (RGBA)
  }

  export interface MagicWandBounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  }

  export interface MagicWandMask {
    data: Uint8Array;
    width: number;
    height: number;
    bounds: MagicWandBounds;
  }

  export interface MagicWandPoint {
    x: number;
    y: number;
  }

  export interface MagicWandContour {
    inner: boolean;
    points: MagicWandPoint[];
  }

  interface MagicWandStatic {
    floodFill(
      image: MagicWandImage,
      px: number,
      py: number,
      colorThreshold: number,
      mask?: Uint8Array | null,
      includeBorders?: boolean
    ): MagicWandMask | null;

    gaussBlur(mask: MagicWandMask, radius: number): MagicWandMask;

    gaussBlurOnlyBorder(
      mask: MagicWandMask,
      radius: number,
      oldMask?: MagicWandMask | null
    ): MagicWandMask;

    getBorderIndices(mask: MagicWandMask): number[];

    traceContours(mask: MagicWandMask): MagicWandContour[];

    simplifyContours(
      contours: MagicWandContour[],
      simplifyTolerant: number,
      simplifyCount: number
    ): MagicWandContour[];
  }

  const MagicWand: MagicWandStatic;
  export default MagicWand;
}