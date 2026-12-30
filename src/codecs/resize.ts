import resize from "@jsquash/resize";

export interface ResizeOptions {
  enabled?: boolean;
  width?: number;
  height?: number;
  method?: "lanczos3" | "catmull" | "catrom" | "mitchell" | "triangle" | "nearest" | string;
  fitMethod?: "stretch" | "contain";
  premultiply?: boolean;
  linearRGB?: boolean;
}

export async function resizeImage(
  imageData: ImageData,
  options?: ResizeOptions
): Promise<ImageData> {
  if (
    !options?.enabled ||
    !options.width ||
    !options.height ||
    options.width <= 0 ||
    options.height <= 0 ||
    (options.width === imageData.width && options.height === imageData.height)
  ) {
    return imageData;
  }

  try {
    const rawMethod = options.method || "lanczos3";
    const validMethod = rawMethod === "catmull" ? "catrom" : rawMethod;

    return await resize(imageData, {
      width: Math.round(options.width),
      height: Math.round(options.height),
      method: validMethod as any,
      fitMethod: options.fitMethod || "stretch",
      premultiply: options.premultiply ?? true,
      linearRGB: options.linearRGB ?? true,
    });
  } catch (error) {
    console.warn("[Resize] Error during image resizing:", error);
    return imageData;
  }
}
